import { Injectable, NotFoundException } from '@nestjs/common';
import { DataSource } from 'typeorm';

interface PublicCategoryRow {
  slug: string;
  parent_slug: string | null;
  records_allowed: boolean;
  name: string;
  summary: string | null;
  description: string | null;
  record_count: string;
  total_count: string;
  image_ready: boolean;
}

interface CountRow {
  total: string;
}

interface PublicRecordRow {
  record_id: string;
  public_id: string;
  slug: string | null;
  title: string;
  summary: string | null;
  description: string | null;
  category_slug: string;
  category_name: string;
  record_type_name: string;
  published_at: Date | null;
  updated_at: Date;
  image_ready: boolean;
  image_caption: string | null;
  image_description: string | null;
  image_alt_text: string | null;
  image_licence: string | null;
  image_credit: string | null;
}

interface PublicFieldRow {
  label: string;
  data_type: string;
  unit: string | null;
  value: unknown;
  option_labels?: Record<string, string> | null;
}

function presentFieldValue(field: PublicFieldRow): unknown {
  const labels = field.option_labels;
  if (!labels) return field.value;
  const label = (value: unknown) => {
    if (typeof value !== 'string' || !Object.hasOwn(labels, value)) return value;
    const text = labels[value];
    return typeof text === 'string' ? text : value;
  };
  return Array.isArray(field.value) ? field.value.map(label) : label(field.value);
}

interface PublicLocationRow {
  label: string | null;
  visibility: string;
  region_label: string | null;
  public_precision_metres: number | null;
  geometry: unknown;
}

interface PublicReferenceRow {
  source_type: string;
  authors: unknown;
  title: string;
  publication: string | null;
  publication_year: number | null;
  identifier: string | null;
  pages_or_figure: string | null;
  source_url: string | null;
  rights_statement: string | null;
  evidence_kind: string;
}

interface PublicMediaRow {
  media_asset_id: string;
  purpose: string;
  caption: string | null;
  description: string | null;
  alt_text: string | null;
  position: number;
  is_primary: boolean;
  media_kind: string;
  rights_statement: string;
  licence: string | null;
  credit: string | null;
}

interface PublicRelatedRecordRow {
  relationship_type: string;
  notes: string | null;
  public_id: string;
  slug: string | null;
  title: string;
  summary: string | null;
  category_slug: string;
  category_name: string;
  record_type_name: string;
  image_ready: boolean;
  image_caption: string | null;
  image_description: string | null;
  image_alt_text: string | null;
  image_licence: string | null;
  image_credit: string | null;
}

@Injectable()
export class PublicScientificContentService {
  constructor(private readonly dataSource: DataSource) {}

  async listCategories(locale = 'en', limit = 50, offset = 0) {
    const safeLimit = Math.min(Math.max(limit, 1), 100);
    const safeOffset = Math.max(offset, 0);
    const rows = await this.loadCategories(locale, safeLimit, safeOffset);
    const firstRow = rows[0];
    // Empty/out-of-range pages have no window total, so retain an exact fallback count.
    const counts = firstRow
      ? [{ total: firstRow.total_count }]
      : await this.dataSource.query<CountRow[]>(
          `SELECT COUNT(*)::text AS total
       FROM categories c
       LEFT JOIN categories p ON p.id = c.parent_id
       JOIN category_translations ct ON ct.category_id = c.id AND ct.locale = $1
       WHERE c.status = 'active' AND c.publication_status = 'published'
         AND (p.id IS NULL OR (p.status = 'active' AND p.publication_status = 'published'))`,
          [locale],
        );
    return {
      items: rows.map((row) => this.presentCategory(row, locale)),
      total: Number(counts[0]?.total ?? 0),
      limit: safeLimit,
      offset: safeOffset,
    };
  }

  async getCategory(slug: string, locale = 'en') {
    const rows = await this.loadCategories(locale, 1, 0, slug);
    const row = rows[0];
    if (!row) throw new NotFoundException('Published category not found.');
    return this.presentCategory(row, locale);
  }

  async listRecords(
    locale = 'en',
    limit = 20,
    offset = 0,
    categorySlug?: string,
    query?: string,
    {
      type,
      direct = false,
      includeTypes = false,
    }: {
      type?: string;
      direct?: boolean;
      includeTypes?: boolean;
    } = {},
  ) {
    const safeLimit = Math.min(Math.max(limit, 1), 100);
    const safeOffset = Math.max(offset, 0);
    const queryText = query?.trim() || null;
    const recordTypeName =
      "CASE WHEN $1 = 'en' THEN COALESCE(tv.schema->>'recordTypeName', rtt.name) ELSE rtt.name END";
    const eligibility = (mediaJoins = '') => `
       FROM scientific_records r
       JOIN categories c ON c.id = r.category_id
       LEFT JOIN categories p ON p.id = c.parent_id
       JOIN record_translations t
         ON t.record_id = r.id AND t.locale = $1 AND t.status = 'published'
       JOIN category_translations ct ON ct.category_id = c.id AND ct.locale = $1
       JOIN record_types rt ON rt.id = r.record_type_id AND rt.status = 'active'
       JOIN record_type_translations rtt ON rtt.record_type_id = rt.id AND rtt.locale = $1
       LEFT JOIN template_versions tv ON tv.id = r.template_version_id
       ${mediaJoins}
       WHERE r.status = 'published'
         AND c.status = 'active' AND c.publication_status = 'published'
         AND (p.id IS NULL OR (p.status = 'active' AND p.publication_status = 'published'))
         AND ($2::text IS NULL OR ${direct ? 'c.slug = $2' : 'r.category_id IN (SELECT id FROM selected_categories)'})`;
    const filters = (text: string, recordType: string) => `
         AND (${text}::text IS NULL OR strpos(
           lower(concat_ws(' ', t.title, t.summary, t.description, ct.name, ${recordTypeName})),
           lower(${text})
         ) > 0)
         AND (${recordType}::text IS NULL OR ${recordTypeName} = ${recordType})`;
    const mediaJoins = `
       LEFT JOIN record_media rm ON rm.record_id = r.id AND rm.is_primary = true
       LEFT JOIN media_assets m ON m.id = rm.media_asset_id
         AND m.media_kind = 'image' AND m.processing_status = 'approved'
         AND btrim(m.rights_statement) <> ''`;
    const rows = await this.dataSource.query<PublicRecordRow[]>(
      `${this.recordCategoryCte()}
       SELECT r.id AS record_id, r.stable_id AS public_id, r.slug,
              t.title, t.summary, t.description,
              c.slug AS category_slug, ct.name AS category_name,
              ${recordTypeName} AS record_type_name,
              r.published_at, r.updated_at,
              (m.id IS NOT NULL) AS image_ready,
              rm.caption AS image_caption, rm.description AS image_description,
              rm.alt_text AS image_alt_text, m.licence AS image_licence,
              m.credit AS image_credit
       ${eligibility(mediaJoins)}
       ${filters('$5', '$6')}
       ORDER BY r.published_at DESC NULLS LAST, r.updated_at DESC, r.stable_id
       LIMIT $3 OFFSET $4`,
      [locale, categorySlug ?? null, safeLimit, safeOffset, queryText, type ?? null],
    );
    const counts = await this.dataSource.query<CountRow[]>(
      `${this.recordCategoryCte()}
       SELECT COUNT(*)::text AS total
       ${eligibility()}
       ${filters('$3', '$4')}`,
      [locale, categorySlug ?? null, queryText, type ?? null],
    );
    const recordTypes = includeTypes
      ? await this.dataSource.query<{ name: string }[]>(
          `${this.recordCategoryCte()}
         SELECT DISTINCT ${recordTypeName} AS name
         ${eligibility()}
         ORDER BY name`,
          [locale, categorySlug ?? null],
        )
      : undefined;
    return {
      items: rows.map((row) => this.presentRecord(row, locale)),
      total: Number(counts[0]?.total ?? 0),
      limit: safeLimit,
      offset: safeOffset,
      ...(recordTypes && { recordTypes: recordTypes.map(({ name }) => name) }),
    };
  }

  async getRecord(publicId: string, locale = 'en') {
    return this.readRecord(locale, 'r.stable_id = $2', [publicId]);
  }

  async getRecordBySlug(category: string, slug: string, locale = 'en') {
    return this.readRecord(
      locale,
      'r.category_id IN (SELECT id FROM selected_categories) AND COALESCE(r.slug, r.stable_id::text) = $3',
      [category, slug],
      this.recordCategoryCte(),
    );
  }

  private async readRecord(locale: string, identity: string, identifiers: string[], prefix = '') {
    const rows = await this.dataSource.query<PublicRecordRow[]>(
      `${prefix} ${this.recordBaseSelect()}
       WHERE ${identity} AND r.status = 'published'
         AND c.status = 'active' AND c.publication_status = 'published'
         AND (p.id IS NULL OR (p.status = 'active' AND p.publication_status = 'published'))`,
      [locale, ...identifiers],
    );
    const row = rows[0];
    if (!row) throw new NotFoundException('Published record not found.');

    const [fields, locations, references, media, relatedRecords] = await Promise.all([
      this.dataSource.query<PublicFieldRow[]>(
        `SELECT COALESCE(fdt.label, fd.stable_key) AS label, fd.data_type, fd.unit,
                r.attributes -> fd.stable_key AS value, fd.validation->'optionLabels' AS option_labels
         FROM scientific_records r
         JOIN field_definitions fd ON fd.template_version_id = r.template_version_id
         LEFT JOIN field_definition_translations fdt
           ON fdt.field_definition_id = fd.id AND fdt.locale = $1
         WHERE r.id = $2 AND r.attributes ? fd.stable_key
         ORDER BY fd.position, fd.stable_key`,
        [locale, row.record_id],
      ),
      this.dataSource.query<PublicLocationRow[]>(
        `SELECT
           CASE WHEN visibility IN ('public', 'approximate') THEN label ELSE NULL END AS label,
           CASE WHEN visibility = 'public' THEN 'public'
                WHEN visibility = 'approximate' THEN 'approximate'
                WHEN region_label IS NOT NULL THEN 'region_only'
                ELSE 'hidden' END AS visibility,
           region_label,
           CASE WHEN visibility IN ('public', 'approximate')
                THEN public_precision_metres ELSE NULL END AS public_precision_metres,
           CASE WHEN visibility IN ('public', 'approximate') AND geometry IS NOT NULL
                THEN ST_AsGeoJSON(geometry)::jsonb ELSE NULL END AS geometry
         FROM public_record_locations
         WHERE record_id = $1
         ORDER BY id`,
        [row.record_id],
      ),
      this.dataSource.query<PublicReferenceRow[]>(
        `SELECT ref.source_type, ref.authors, ref.title, ref.publication,
                ref.publication_year, ref.identifier, ref.pages_or_figure,
                CASE WHEN ref.source_url ~ '^https://' THEN ref.source_url ELSE NULL END AS source_url,
                ref.rights_statement, e.evidence_kind
         FROM record_evidence e
         JOIN scientific_references ref ON ref.id = e.reference_id
          WHERE e.record_id = $1
         ORDER BY ref.publication_year DESC NULLS LAST, ref.title, ref.id`,
        [row.record_id],
      ),
      this.dataSource.query<PublicMediaRow[]>(
        `SELECT m.id AS media_asset_id, rm.purpose, rm.caption, rm.description,
                  rm.alt_text, rm.position, rm.is_primary, m.media_kind,
                  m.rights_statement, m.licence, m.credit
           FROM record_media rm
           JOIN media_assets m ON m.id = rm.media_asset_id
           WHERE rm.record_id = $1
             AND m.processing_status = 'approved'
             AND btrim(m.rights_statement) <> ''
           ORDER BY rm.is_primary DESC, rm.position, m.id`,
        [row.record_id],
      ),
      this.dataSource.query<PublicRelatedRecordRow[]>(
        `SELECT rel.relationship_type, rel.notes,
                  target.stable_id AS public_id, target.slug,
                  target_translation.title, target_translation.summary,
                  target_category.slug AS category_slug,
                  target_category_translation.name AS category_name,
                  CASE WHEN $1 = 'en' THEN COALESCE(target_template.schema->>'recordTypeName', target_record_type_translation.name)
                       ELSE target_record_type_translation.name END AS record_type_name,
                  (target_media.id IS NOT NULL) AS image_ready,
                  target_attachment.caption AS image_caption,
                  target_attachment.description AS image_description,
                  target_attachment.alt_text AS image_alt_text,
                  target_media.licence AS image_licence,
                  target_media.credit AS image_credit
           FROM content_relationships rel
           JOIN scientific_records target
             ON rel.target_type = 'record' AND target.id = rel.target_id
           JOIN record_translations target_translation
             ON target_translation.record_id = target.id
            AND target_translation.locale = $1
            AND target_translation.status = 'published'
           JOIN categories target_category ON target_category.id = target.category_id
           LEFT JOIN categories target_parent ON target_parent.id = target_category.parent_id
           JOIN category_translations target_category_translation
             ON target_category_translation.category_id = target_category.id
            AND target_category_translation.locale = $1
           JOIN record_types target_record_type
             ON target_record_type.id = target.record_type_id
            AND target_record_type.status = 'active'
           JOIN record_type_translations target_record_type_translation
             ON target_record_type_translation.record_type_id = target_record_type.id
            AND target_record_type_translation.locale = $1
           LEFT JOIN template_versions target_template ON target_template.id = target.template_version_id
           LEFT JOIN record_media target_attachment
             ON target_attachment.record_id = target.id AND target_attachment.is_primary = true
           LEFT JOIN media_assets target_media
             ON target_media.id = target_attachment.media_asset_id
            AND target_media.media_kind = 'image'
            AND target_media.processing_status = 'approved'
            AND btrim(target_media.rights_statement) <> ''
           WHERE rel.source_type = 'record' AND rel.source_id = $2
             AND target.status = 'published'
             AND target_category.status = 'active'
             AND target_category.publication_status = 'published'
             AND (target_parent.id IS NULL OR (
               target_parent.status = 'active'
               AND target_parent.publication_status = 'published'
             ))
           ORDER BY rel.created_at, rel.id`,
        [locale, row.record_id],
      ),
    ]);

    return {
      ...this.presentRecord(row, locale),
      description: row.description,
      fields: fields.map((field) => ({
        label: field.label,
        dataType: field.data_type,
        unit: field.unit,
        value: presentFieldValue(field),
      })),
      locations: locations.map((location) => ({
        label: location.label,
        visibility: location.visibility,
        regionLabel: location.region_label,
        precisionMetres: location.public_precision_metres,
        geometry: location.geometry,
      })),
      references: references.map((reference) => ({
        sourceType: reference.source_type,
        authors: this.safeAuthors(reference.authors),
        title: reference.title,
        publication: reference.publication,
        year: reference.publication_year,
        identifier: reference.identifier,
        pagesOrFigure: reference.pages_or_figure,
        url: reference.source_url,
        rightsStatement: reference.rights_statement,
        evidenceKind: reference.evidence_kind,
      })),
      media: media.map((item) => ({
        id: item.media_asset_id,
        kind: item.media_kind,
        purpose: item.purpose,
        caption: item.caption,
        description: item.description,
        altText: item.alt_text,
        isPrimary: item.is_primary,
        rightsStatement: item.rights_statement,
        licence: item.licence,
        credit: item.credit,
        viewEndpoint:
          item.media_kind === 'image'
            ? `/api/v1/public/scientific/records/${row.public_id}/images/${item.media_asset_id}`
            : null,
      })),
      relatedRecords: relatedRecords.map((related) => ({
        publicId: related.public_id,
        slug: related.slug,
        title: related.title,
        summary: related.summary,
        category: { slug: related.category_slug, name: related.category_name },
        recordType: related.record_type_name,
        relationshipType: related.relationship_type,
        notes: related.notes,
        image: related.image_ready
          ? {
              viewEndpoint: `/api/v1/public/scientific/records/${related.public_id}/image`,
              caption: related.image_caption,
              description: related.image_description,
              altText: related.image_alt_text,
              licence: related.image_licence,
              credit: related.image_credit,
            }
          : null,
      })),
    };
  }

  async getCategoryImageAssetId(slug: string): Promise<string> {
    const rows = await this.dataSource.query<Array<{ id: string }>>(
      `SELECT m.id
       FROM categories c
       LEFT JOIN categories p ON p.id = c.parent_id
       JOIN media_assets m ON m.id = c.image_media_asset_id
       WHERE c.slug = $1 AND c.status = 'active' AND c.publication_status = 'published'
         AND (p.id IS NULL OR (p.status = 'active' AND p.publication_status = 'published'))
         AND m.media_kind = 'image' AND m.processing_status = 'approved'
         AND btrim(m.rights_statement) <> ''`,
      [slug],
    );
    if (!rows[0]) throw new NotFoundException('Published image not found.');
    return rows[0].id;
  }

  async getRecordImageAssetId(publicId: string): Promise<string> {
    const rows = await this.dataSource.query<Array<{ id: string }>>(
      `SELECT m.id
       FROM scientific_records r
       JOIN categories c ON c.id = r.category_id
       LEFT JOIN categories p ON p.id = c.parent_id
       JOIN record_media rm ON rm.record_id = r.id AND rm.is_primary = true
       JOIN media_assets m ON m.id = rm.media_asset_id
       WHERE r.stable_id = $1 AND r.status = 'published'
         AND c.status = 'active' AND c.publication_status = 'published'
         AND (p.id IS NULL OR (p.status = 'active' AND p.publication_status = 'published'))
         AND m.media_kind = 'image' AND m.processing_status = 'approved'
         AND btrim(m.rights_statement) <> ''`,
      [publicId],
    );
    if (!rows[0]) throw new NotFoundException('Published image not found.');
    return rows[0].id;
  }

  async getRecordAttachmentImageAssetId(publicId: string, mediaAssetId: string): Promise<string> {
    const rows = await this.dataSource.query<Array<{ id: string }>>(
      `SELECT m.id
       FROM scientific_records r
       JOIN categories c ON c.id = r.category_id
       LEFT JOIN categories p ON p.id = c.parent_id
       JOIN record_media rm ON rm.record_id = r.id AND rm.media_asset_id = $2
       JOIN media_assets m ON m.id = rm.media_asset_id
       WHERE r.stable_id = $1 AND r.status = 'published'
         AND c.status = 'active' AND c.publication_status = 'published'
         AND (p.id IS NULL OR (p.status = 'active' AND p.publication_status = 'published'))
         AND m.media_kind = 'image' AND m.processing_status = 'approved'
         AND btrim(m.rights_statement) <> ''`,
      [publicId, mediaAssetId],
    );
    if (!rows[0]) throw new NotFoundException('Published image not found.');
    return rows[0].id;
  }

  private async loadCategories(locale: string, limit: number, offset: number, slug?: string) {
    return this.dataSource.query<PublicCategoryRow[]>(
      `WITH selected_categories AS (
         SELECT c.id, c.slug, c.parent_id, c.position, p.slug AS parent_slug,
                c.records_allowed, c.image_media_asset_id,
                ct.name, ct.summary, ct.description, COUNT(*) OVER () AS total_count
         FROM categories c
         LEFT JOIN categories p ON p.id = c.parent_id
         JOIN category_translations ct ON ct.category_id = c.id AND ct.locale = $1
         WHERE c.status = 'active' AND c.publication_status = 'published'
           AND (p.id IS NULL OR (p.status = 'active' AND p.publication_status = 'published'))
           AND ($4::text IS NULL OR c.slug = $4)
         ORDER BY c.parent_id NULLS FIRST, c.position, c.slug
         LIMIT $2 OFFSET $3
       )
       SELECT c.slug, c.parent_slug, c.records_allowed,
              c.name, c.summary, c.description,
              counts.record_count::text, c.total_count::text,
              (m.id IS NOT NULL) AS image_ready
       FROM selected_categories c
       LEFT JOIN media_assets m ON m.id = c.image_media_asset_id
         AND m.media_kind = 'image' AND m.processing_status = 'approved'
         AND btrim(m.rights_statement) <> ''
       LEFT JOIN LATERAL (
         WITH RECURSIVE descendants AS (
           SELECT c.id
           UNION ALL
           SELECT child.id FROM categories child
           JOIN descendants d ON child.parent_id = d.id
           WHERE child.status = 'active' AND child.publication_status = 'published'
         )
         SELECT COUNT(*) AS record_count
         FROM scientific_records r
         JOIN descendants d ON d.id = r.category_id
         JOIN record_translations rt
           ON rt.record_id = r.id AND rt.locale = $1 AND rt.status = 'published'
         WHERE r.status = 'published'
       ) counts ON true
       ORDER BY c.parent_id NULLS FIRST, c.position, c.slug`,
      [locale, limit, offset, slug ?? null],
    );
  }

  private presentCategory(row: PublicCategoryRow, locale: string) {
    return {
      slug: row.slug,
      parentSlug: row.parent_slug,
      name: row.name,
      summary: row.summary,
      description: row.description,
      recordsAllowed: row.records_allowed,
      recordCount: Number(row.record_count),
      locale,
      image: row.image_ready
        ? {
            viewEndpoint: `/api/v1/public/scientific/categories/${encodeURIComponent(row.slug)}/image`,
          }
        : null,
    };
  }

  private presentRecord(row: PublicRecordRow, locale: string) {
    return {
      publicId: row.public_id,
      slug: row.slug,
      title: row.title,
      summary: row.summary,
      category: { slug: row.category_slug, name: row.category_name },
      recordType: row.record_type_name,
      locale,
      publishedAt: row.published_at?.toISOString() ?? null,
      updatedAt: row.updated_at.toISOString(),
      image: row.image_ready
        ? {
            viewEndpoint: `/api/v1/public/scientific/records/${encodeURIComponent(row.public_id)}/image`,
            caption: row.image_caption,
            description: row.image_description,
            altText: row.image_alt_text,
            licence: row.image_licence,
            credit: row.image_credit,
          }
        : null,
    };
  }

  private recordCategoryCte(): string {
    return `WITH RECURSIVE selected_categories AS (
      SELECT id FROM categories
      WHERE $2::text IS NOT NULL AND slug = $2
        AND status = 'active' AND publication_status = 'published'
      UNION ALL
      SELECT child.id FROM categories child
      JOIN selected_categories selected ON child.parent_id = selected.id
      WHERE child.status = 'active' AND child.publication_status = 'published'
    )`;
  }

  private recordBaseSelect(): string {
    return `SELECT r.id AS record_id, r.stable_id AS public_id, r.slug,
                   t.title, t.summary, t.description,
                   c.slug AS category_slug, ct.name AS category_name,
                   CASE WHEN $1 = 'en' THEN COALESCE(tv.schema->>'recordTypeName', rtt.name)
                        ELSE rtt.name END AS record_type_name,
                   r.published_at, r.updated_at,
                   (m.id IS NOT NULL) AS image_ready,
                   rm.caption AS image_caption, rm.description AS image_description,
                   rm.alt_text AS image_alt_text, m.licence AS image_licence,
                   m.credit AS image_credit
            FROM scientific_records r
            JOIN categories c ON c.id = r.category_id
            LEFT JOIN categories p ON p.id = c.parent_id
            JOIN record_translations t
              ON t.record_id = r.id AND t.locale = $1 AND t.status = 'published'
            JOIN category_translations ct ON ct.category_id = c.id AND ct.locale = $1
            JOIN record_types rt ON rt.id = r.record_type_id AND rt.status = 'active'
            JOIN record_type_translations rtt ON rtt.record_type_id = rt.id AND rtt.locale = $1
            LEFT JOIN template_versions tv ON tv.id = r.template_version_id
            LEFT JOIN record_media rm ON rm.record_id = r.id AND rm.is_primary = true
            LEFT JOIN media_assets m ON m.id = rm.media_asset_id
              AND m.media_kind = 'image' AND m.processing_status = 'approved'
              AND btrim(m.rights_statement) <> ''`;
  }

  private safeAuthors(value: unknown): string[] {
    return Array.isArray(value)
      ? value.filter((author): author is string => typeof author === 'string')
      : [];
  }
}
