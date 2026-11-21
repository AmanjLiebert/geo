import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import { DataSource, EntityManager } from 'typeorm';
import {
  ArchiveCategoryRecordFormDto,
  CreateCategoryRecordFormDto,
  EditCategoryRecordFormDto,
  RecordFormFieldDto,
} from './dto/category-record-form.dto';
import { FieldDataType } from './scientific-content.types';

type Binding = {
  id: string;
  stable_key: string;
  version_id: string;
  version: number;
  template_id: string;
  template_key: string;
  archived_for_new_records_at: Date | null;
};

type FormField = {
  id: string;
  stable_key: string;
  data_type: FieldDataType;
  validation: Record<string, unknown>;
  unit: string | null;
  searchable: boolean;
  filterable: boolean;
  label: string | null;
  help_text: string | null;
};

const generalRecordKey = 'general_geological_record';

@Injectable()
export class CategoryRecordFormsService {
  constructor(private readonly dataSource: DataSource) {}

  async list(categoryId: string) {
    const rows = await this.dataSource.query<
      Array<{
        id: string;
        name: string;
        version_id: string;
        archived: boolean;
        protected_default: boolean;
        record_count: number;
      }>
    >(
      `SELECT rt.id, COALESCE(tv.schema->>'recordTypeName', rtt.name, rt.stable_key) AS name,
              tv.id AS version_id, crt.archived_for_new_records_at IS NOT NULL AS archived,
              rt.stable_key = $2 AS protected_default,
              (SELECT count(*)::int FROM scientific_records r
               WHERE r.category_id = c.id AND r.record_type_id = rt.id) AS record_count
       FROM categories c
       LEFT JOIN categories p ON p.id = c.parent_id
       JOIN category_record_types crt ON crt.category_id = c.id AND crt.status = 'active'
       JOIN record_types rt ON rt.id = crt.record_type_id AND rt.status = 'active'
       JOIN template_versions tv ON tv.id = crt.active_template_version_id AND tv.status = 'active'
       LEFT JOIN record_type_translations rtt ON rtt.record_type_id = rt.id AND rtt.locale = 'en'
       WHERE c.id = $1 AND c.status = 'active'
         AND (p.id IS NULL OR p.status = 'active')
       ORDER BY crt.archived_for_new_records_at NULLS FIRST, crt.position, rt.stable_key`,
      [categoryId, generalRecordKey],
    );
    return {
      items: rows.map((row) => ({
        id: row.id,
        name: row.name,
        versionId: row.version_id,
        archived: row.archived,
        protectedDefault: row.protected_default,
        recordCount: row.record_count,
      })),
    };
  }

  async create(actorId: string, categoryId: string, input: CreateCategoryRecordFormDto) {
    return this.dataSource.transaction(async (manager) => {
      await this.lockCategory(manager, categoryId);
      const recordTypeId = randomUUID();
      const name = input.name.trim();
      await manager.query(`INSERT INTO record_types (id, stable_key) VALUES ($1, $2)`, [
        recordTypeId,
        `managed_${recordTypeId.replaceAll('-', '')}`,
      ]);
      await manager.query(
        `INSERT INTO record_type_translations (record_type_id, locale, name) VALUES ($1, 'en', $2)`,
        [recordTypeId, name],
      );
      const versionId = await this.saveVersion(manager, actorId, categoryId, recordTypeId, input);
      await manager.query(
        `UPDATE categories SET records_allowed = true WHERE id = $1 AND NOT records_allowed`,
        [categoryId],
      );
      await manager.query(
        `INSERT INTO category_record_types (category_id, record_type_id, active_template_version_id, position)
         VALUES ($1, $2, $3, (SELECT COALESCE(MAX(position), -1) + 1
                              FROM category_record_types WHERE category_id = $1))`,
        [categoryId, recordTypeId, versionId],
      );
      await this.audit(
        manager,
        actorId,
        'record-type.created',
        categoryId,
        recordTypeId,
        versionId,
      );
      return { id: recordTypeId, versionId };
    });
  }

  async edit(
    actorId: string,
    categoryId: string,
    recordTypeId: string,
    input: EditCategoryRecordFormDto,
  ) {
    return this.dataSource.transaction(async (manager) => {
      const binding = await this.lockBinding(
        manager,
        categoryId,
        recordTypeId,
        input.expectedVersionId,
      );
      const versionId = await this.saveVersion(
        manager,
        actorId,
        categoryId,
        recordTypeId,
        input,
        binding,
      );
      await manager.query(
        `UPDATE category_record_types SET active_template_version_id = $3
         WHERE category_id = $1 AND record_type_id = $2`,
        [categoryId, recordTypeId, versionId],
      );
      await this.audit(
        manager,
        actorId,
        'record-type.form-updated',
        categoryId,
        recordTypeId,
        versionId,
      );
      return { id: recordTypeId, versionId };
    });
  }

  async archive(
    actorId: string,
    categoryId: string,
    recordTypeId: string,
    input: ArchiveCategoryRecordFormDto,
  ) {
    return this.dataSource.transaction(async (manager) => {
      const binding = await this.lockBinding(
        manager,
        categoryId,
        recordTypeId,
        input.expectedVersionId,
      );
      const [choices] = await manager.query<Array<{ count: number }>>(
        `SELECT count(*)::int AS count FROM category_record_types crt
         JOIN record_types rt ON rt.id = crt.record_type_id AND rt.status = 'active'
         JOIN template_versions tv ON tv.id = crt.active_template_version_id AND tv.status = 'active'
         WHERE crt.category_id = $1 AND crt.status = 'active' AND crt.archived_for_new_records_at IS NULL`,
        [categoryId],
      );
      if (binding.stable_key === generalRecordKey || (choices?.count ?? 0) <= 1) {
        throw new ConflictException(
          'Keep the default and at least one record type available for this category.',
        );
      }
      const [usage] = await manager.query<Array<{ count: number }>>(
        `SELECT count(*)::int AS count FROM scientific_records WHERE category_id = $1 AND record_type_id = $2`,
        [categoryId, recordTypeId],
      );
      if (usage?.count !== input.expectedRecordCount) {
        throw new ConflictException(
          'The number of saved records changed. Refresh and review before removing this type.',
        );
      }
      await manager.query(
        `UPDATE category_record_types SET archived_for_new_records_at = now()
         WHERE category_id = $1 AND record_type_id = $2`,
        [categoryId, recordTypeId],
      );
      await this.audit(
        manager,
        actorId,
        'record-type.removed-from-category',
        categoryId,
        recordTypeId,
        binding.version_id,
      );
      return { id: recordTypeId, archived: true };
    });
  }

  private async lockCategory(manager: EntityManager, categoryId: string) {
    const rows = await manager.query<Array<{ id: string }>>(
      `SELECT c.id FROM categories c LEFT JOIN categories p ON p.id = c.parent_id
       WHERE c.id = $1 AND c.status = 'active'
         AND (p.id IS NULL OR p.status = 'active') FOR NO KEY UPDATE OF c`,
      [categoryId],
    );
    if (!rows.length) throw new NotFoundException('This category is unavailable for records.');
  }

  private async lockBinding(
    manager: EntityManager,
    categoryId: string,
    recordTypeId: string,
    versionId: string,
  ) {
    await this.lockCategory(manager, categoryId);
    const [binding] = await manager.query<Binding[]>(
      `SELECT rt.id, rt.stable_key, tv.id AS version_id, tv.version, tv.template_id,
              t.stable_key AS template_key, crt.archived_for_new_records_at
       FROM category_record_types crt
       JOIN record_types rt ON rt.id = crt.record_type_id AND rt.status = 'active'
       JOIN template_versions tv ON tv.id = crt.active_template_version_id AND tv.status = 'active'
       JOIN record_templates t ON t.id = tv.template_id AND t.status = 'active' AND t.record_type_id = rt.id
       WHERE crt.category_id = $1 AND crt.record_type_id = $2 AND crt.status = 'active' FOR UPDATE OF crt`,
      [categoryId, recordTypeId],
    );
    if (!binding)
      throw new NotFoundException('This record type does not belong to the selected category.');
    if (binding.version_id !== versionId || binding.archived_for_new_records_at) {
      throw new ConflictException('This record type changed. Refresh and try again.');
    }
    return binding;
  }

  private async saveVersion(
    manager: EntityManager,
    actorId: string,
    categoryId: string,
    recordTypeId: string,
    input: CreateCategoryRecordFormDto,
    previous?: Binding,
  ) {
    const templateKey = `managed_${categoryId.replaceAll('-', '')}_${recordTypeId.replaceAll('-', '')}`;
    const versionId = randomUUID();
    const existingTemplate = previous?.template_key === templateKey ? previous : undefined;
    const templateId = existingTemplate?.template_id ?? randomUUID();
    if (!existingTemplate) {
      await manager.query(
        `INSERT INTO record_templates (id, record_type_id, stable_key, name) VALUES ($1, $2, $3, $4)`,
        [templateId, recordTypeId, templateKey, input.name.trim()],
      );
    }
    await manager.query(
      `INSERT INTO template_versions (id, template_id, version, schema, created_by_user_id)
       VALUES ($1, $2, $3, $4::jsonb, $5)`,
      [
        versionId,
        templateId,
        (previous?.version ?? 0) + 1,
        JSON.stringify({ recordTypeName: input.name.trim() }),
        actorId,
      ],
    );
    const oldFields = previous
      ? await manager.query<FormField[]>(
          `SELECT f.id, f.stable_key, f.data_type, f.validation, f.unit, f.searchable, f.filterable, ft.label, ft.help_text
       FROM field_definitions f LEFT JOIN field_definition_translations ft ON ft.field_definition_id = f.id AND ft.locale = 'en'
       WHERE f.template_version_id = $1 AND f.status = 'active'`,
          [previous.version_id],
        )
      : [];
    const fieldsByKey = new Map(oldFields.map((field) => [field.stable_key, field]));
    const seen = new Set<string>();
    for (const [position, field] of input.fields.entries()) {
      const key = field.key ?? `field_${randomUUID().replaceAll('-', '')}`;
      const old = field.key ? fieldsByKey.get(field.key) : undefined;
      if ((field.key && !old) || seen.has(key))
        throw new BadRequestException('A field is duplicated or no longer belongs to this form.');
      seen.add(key);
      await this.saveField(manager, versionId, position, key, field, old);
    }
    if (existingTemplate) {
      await manager.query(`UPDATE template_versions SET status = 'deprecated' WHERE id = $1`, [
        existingTemplate.version_id,
      ]);
    }
    await manager.query(`UPDATE template_versions SET status = 'active' WHERE id = $1`, [
      versionId,
    ]);
    return versionId;
  }

  private async saveField(
    manager: EntityManager,
    versionId: string,
    position: number,
    key: string,
    field: RecordFormFieldDto,
    old?: FormField,
  ) {
    const compatible = old?.data_type === field.dataType ? old : undefined;
    const rules = { ...compatible?.validation };
    const isChoice =
      field.dataType === FieldDataType.CHOICE || field.dataType === FieldDataType.MULTI_CHOICE;
    if (isChoice !== field.options.length > 0) {
      throw new BadRequestException(
        isChoice ? 'Add at least one choice.' : 'Only choice fields can have choices.',
      );
    }
    if (isChoice) {
      const priorOptions = old?.validation.options;
      const priorKeys = new Set(Array.isArray(priorOptions) ? priorOptions : []);
      const labels = new Map<string, string>();
      const seenLabels = new Set<string>();
      for (const option of field.options) {
        const optionKey = option.key ?? `option_${randomUUID().replaceAll('-', '')}`;
        const label = option.label.trim();
        if (
          (option.key && !priorKeys.has(option.key)) ||
          labels.has(optionKey) ||
          seenLabels.has(label)
        ) {
          throw new BadRequestException('Choices must be unique and belong to this field.');
        }
        labels.set(optionKey, label);
        seenLabels.add(label);
      }
      rules.options = [...labels.keys()];
      rules.optionLabels = Object.fromEntries(labels);
    }
    const id = randomUUID();
    const label = field.label.trim();
    await manager.query(
      `INSERT INTO field_definitions (id, template_version_id, stable_key, data_type, required, validation, unit, searchable, filterable, position)
       VALUES ($1, $2, $3, $4, $5, $6::jsonb, $7, $8, $9, $10)`,
      [
        id,
        versionId,
        key,
        field.dataType,
        field.required,
        JSON.stringify(rules),
        compatible?.unit ?? null,
        compatible?.searchable ?? false,
        compatible?.filterable ?? false,
        position,
      ],
    );
    await manager.query(
      `INSERT INTO field_definition_translations (field_definition_id, locale, label, help_text) VALUES ($1, 'en', $2, $3)`,
      [id, label, compatible?.help_text ?? null],
    );
    if (compatible?.label === label) {
      await manager.query(
        `INSERT INTO field_definition_translations (field_definition_id, locale, label, help_text, review_status)
         SELECT $1, locale, label, help_text, review_status FROM field_definition_translations
         WHERE field_definition_id = $2 AND locale <> 'en'`,
        [id, compatible.id],
      );
    }
  }

  private async audit(
    manager: EntityManager,
    actorId: string,
    action: string,
    categoryId: string,
    recordTypeId: string,
    versionId: string,
  ) {
    await manager.query(
      `INSERT INTO content_audit_events (actor_user_id, action, target_type, target_id, metadata)
       VALUES ($1, $2, 'record_type', $3, $4::jsonb)`,
      [actorId, action, recordTypeId, JSON.stringify({ categoryId, templateVersionId: versionId })],
    );
  }
}
