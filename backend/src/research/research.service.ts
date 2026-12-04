/* eslint-disable @typescript-eslint/no-unsafe-assignment, @typescript-eslint/no-unsafe-member-access, @typescript-eslint/no-unsafe-return */
import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import { DataSource, EntityManager } from 'typeorm';
import { RESEARCH_PDF_RIGHTS } from '../media/research-upload-policy';
import { ResearchLibraryQueryDto, ResearchMetadataUpdateDto } from './dto/research-library.dto';
import { ResearchMetadataDto } from './dto/research-submission.dto';
import {
  AddContributorDto,
  AttachResearchMediaDto,
  CreateResearchDto,
  UpsertResearchTranslationDto,
} from './dto/research.dto';

interface ResearchRow {
  id: string;
  owner_user_id: string;
  status: string;
  published_at?: Date | null;
}

interface ResearchPublicationListRow {
  id: string;
  status: string;
  publication_year: number | null;
  doi: string | null;
  updated_at: Date | string;
  title: string | null;
}

interface CountRow {
  total: string;
}

export interface ManagedResearchItem {
  id: string;
  title: string | null;
  summary?: string | null;
  researchType: string | null;
  author: string | null;
  doi: string | null;
  updatedAt: Date;
  status: 'draft' | 'in_review' | 'published' | 'archived';
  publicId: string | null;
  canManage: boolean;
  version: number;
}

const libraryFrom = `FROM research_publications p
  LEFT JOIN research_submissions s ON s.publication_id = p.id
  LEFT JOIN LATERAL (
    SELECT locale, title, abstract FROM research_translations WHERE research_publication_id = p.id
    ORDER BY CASE WHEN s.id IS NOT NULL AND locale = 'und' THEN 0 WHEN locale = 'en' THEN 1 ELSE 2 END, locale
    LIMIT 1
  ) t ON true`;
const hasOnlineDocument = `EXISTS (
    SELECT 1 FROM research_media rm JOIN media_assets m ON m.id=rm.media_asset_id
    JOIN media_derivatives d ON d.media_asset_id=m.id AND d.derivative_kind='page' AND d.content_type='image/webp'
    WHERE rm.research_publication_id=p.id AND rm.media_asset_id=s.media_asset_id AND rm.purpose='document'
      AND m.research_upload AND m.processing_status='approved' AND m.scanner_result='clean'
      AND m.detected_content_type='application/pdf' AND m.rights_statement=p.rights_statement AND btrim(m.rights_statement)<>''
  )`;
const libraryFields = `p.id, t.title, p.research_type AS "researchType", p.doi, p.status,
  p.updated_at AS "updatedAt", a.display_name AS author,
  CASE WHEN p.status = 'published' AND s.id IS NOT NULL AND ${hasOnlineDocument} THEN p.stable_id END AS "publicId",
  ($2::boolean OR COALESCE(s.submitter_id, p.owner_user_id) = $1::uuid) AS "canManage",
  COALESCE((SELECT max(r.revision) FROM research_revisions r WHERE r.research_publication_id = p.id), 0) AS version`;
const libraryAuthor = `LEFT JOIN LATERAL (
    SELECT id, display_name FROM research_contributors WHERE research_publication_id = p.id AND contribution_role = 'author'
    ORDER BY position, id LIMIT 1
  ) a ON true`;

@Injectable()
export class ResearchService {
  constructor(private readonly dataSource: DataSource) {}

  async list(limit = 50, offset = 0, status?: string) {
    const safeLimit = Math.min(Math.max(limit, 1), 100);
    const safeOffset = Math.max(offset, 0);
    const values: unknown[] = [safeLimit, safeOffset];
    const statusClause = status ? `WHERE p.status = $3` : '';
    if (status) values.push(status);

    const rows = (await this.dataSource.query(
      `SELECT p.id, p.status, p.publication_year, p.doi, p.updated_at,
        t.title
       FROM research_publications p
       LEFT JOIN LATERAL (
         SELECT title FROM research_translations WHERE research_publication_id = p.id
         ORDER BY CASE WHEN locale = 'en' THEN 0 ELSE 1 END, locale LIMIT 1
       ) t ON true
       ${statusClause}
       ORDER BY p.updated_at DESC, p.id
       LIMIT $1 OFFSET $2`,
      values,
    )) as unknown as ResearchPublicationListRow[];

    const countRows = (await this.dataSource.query(
      `SELECT COUNT(*)::text AS total FROM research_publications p ${status ? 'WHERE p.status = $1' : ''}`,
      status ? [status] : [],
    )) as unknown as CountRow[];

    return {
      items: rows.map((row) => ({
        id: row.id,
        title: row.title,
        status: row.status,
        publicationYear: row.publication_year,
        doi: row.doi,
        updatedAt: new Date(row.updated_at).toISOString(),
      })),
      total: Number(countRows[0]?.total ?? 0),
      limit: safeLimit,
      offset: safeOffset,
    };
  }

  async library(actorId: string, isAdmin: boolean, query: ResearchLibraryQueryDto) {
    const limit = query.limit ?? 25;
    const offset = query.offset ?? 0;
    const filter = (
      status: string,
      q: string,
    ) => `WHERE (CASE WHEN ${status} = 'active' THEN p.status <> 'archived' ELSE p.status::text = ${status} END)
      AND (${q} = '' OR strpos(lower(concat_ws(' ', t.title, p.research_type, p.doi)), lower(${q})) > 0
        OR EXISTS (SELECT 1 FROM research_contributors c WHERE c.research_publication_id = p.id
          AND strpos(lower(c.display_name), lower(${q})) > 0))`;
    const order =
      query.sort === 'title' ? 'lower(t.title) ASC NULLS LAST, p.id' : 'p.updated_at DESC, p.id';
    const rows = await this.dataSource.query<ManagedResearchItem[]>(
      `SELECT ${libraryFields} ${libraryFrom} ${libraryAuthor} ${filter('$3', '$4')} ORDER BY ${order} LIMIT $5 OFFSET $6`,
      [actorId, isAdmin, query.status, query.q, limit, offset],
    );
    const [count] = await this.dataSource.query<CountRow[]>(
      `SELECT count(*)::text AS total ${libraryFrom} ${filter('$1', '$2')}`,
      [query.status, query.q],
    );
    return { items: rows, total: Number(count?.total ?? 0), limit, offset };
  }

  async managedItem(actorId: string, isAdmin: boolean, id: string) {
    const [row] = await this.dataSource.query<ManagedResearchItem[]>(
      `SELECT ${libraryFields}, t.abstract AS summary ${libraryFrom} ${libraryAuthor} WHERE p.id = $3`,
      [actorId, isAdmin, id],
    );
    if (!row) throw new NotFoundException('Research publication not found.');
    return row;
  }

  async updateMetadata(
    actorId: string,
    isAdmin: boolean,
    id: string,
    input: ResearchMetadataUpdateDto,
  ) {
    await this.dataSource.transaction(async (manager) => {
      const row = await this.lockManaged(manager, actorId, isAdmin, id, input.version);
      if (row.status === 'archived')
        throw new ConflictException('Restore this publication before editing its details.');
      const [existing] = await manager.query<
        Array<{
          locale: string | null;
          title: string | null;
          summary: string | null;
          authorId: string | null;
        }>
      >(
        `SELECT t.locale, t.title, t.abstract AS summary, a.id AS "authorId" ${libraryFrom} ${libraryAuthor} WHERE p.id = $1`,
        [id],
      );
      const summary =
        input.summary === undefined ? (existing?.summary ?? null) : input.summary || null;
      if (existing?.locale && (existing.title !== input.title || existing.summary !== summary)) {
        await manager.query(
          `UPDATE research_translations SET title=$3, abstract=$4, updated_at=now(),
            status=CASE WHEN status='published' THEN status ELSE 'draft' END,
            reviewer_user_id=CASE WHEN status='published' THEN reviewer_user_id ELSE NULL END
           WHERE research_publication_id=$1 AND locale=$2`,
          [id, existing.locale, input.title, summary],
        );
      } else if (!existing?.locale) {
        await manager.query(
          `INSERT INTO research_translations (research_publication_id, locale, title, translator_user_id, abstract)
           VALUES ($1,'und',$2,$3,$4)`,
          [id, input.title, actorId, summary],
        );
      }
      if (existing?.authorId) {
        await manager.query(`UPDATE research_contributors SET display_name=$2 WHERE id=$1`, [
          existing.authorId,
          input.author,
        ]);
      } else {
        await manager.query(
          `INSERT INTO research_contributors (id, research_publication_id, display_name, contribution_role)
           VALUES ($1,$2,$3,'author')`,
          [randomUUID(), id, input.author],
        );
      }
      await manager.query(
        `UPDATE research_publications SET research_type=$2, updated_at=now() WHERE id=$1`,
        [id, input.researchType],
      );
      await this.revision(manager, id, actorId, 'research.metadata-updated');
    });
    return this.managedItem(actorId, isAdmin, id);
  }

  async get(id: string) {
    const rows = await this.dataSource.query(`SELECT * FROM research_publications WHERE id = $1`, [
      id,
    ]);
    if (!rows[0]) throw new NotFoundException('Research publication not found.');
    const translations = await this.dataSource.query(
      `SELECT * FROM research_translations WHERE research_publication_id = $1 ORDER BY locale`,
      [id],
    );
    const contributors = await this.dataSource.query(
      `SELECT * FROM research_contributors WHERE research_publication_id = $1 ORDER BY position, id`,
      [id],
    );
    return { ...rows[0], translations, contributors };
  }

  async create(actorUserId: string, input: CreateResearchDto) {
    const id = randomUUID();
    await this.dataSource.transaction(async (manager) => {
      await manager.query(
        `INSERT INTO research_publications (
          id, stable_id, slug, publication_year, doi, rights_statement, owner_user_id
        ) VALUES ($1,$2,$3,$4,$5,$6,$7)`,
        [
          id,
          randomUUID(),
          input.slug ?? null,
          input.publicationYear ?? null,
          input.doi ?? null,
          input.rightsStatement.trim(),
          actorUserId,
        ],
      );
      await this.revision(manager, id, actorUserId, 'research.created');
    });
    return this.get(id);
  }

  async upsertTranslation(
    actorUserId: string,
    id: string,
    locale: string,
    input: UpsertResearchTranslationDto,
  ) {
    await this.assertEditable(id);
    await this.dataSource.transaction(async (manager) => {
      const status = 'draft';
      await manager.query(
        `INSERT INTO research_translations (
          research_publication_id, locale, title, abstract, status, translator_user_id, reviewer_user_id
        ) VALUES ($1,$2,$3,$4,$5,$6,$7)
        ON CONFLICT (research_publication_id, locale) DO UPDATE SET
          title=EXCLUDED.title, abstract=EXCLUDED.abstract, status=EXCLUDED.status,
          translator_user_id=EXCLUDED.translator_user_id, reviewer_user_id=EXCLUDED.reviewer_user_id,
          updated_at=now()`,
        [id, locale, input.title.trim(), input.abstract?.trim() || null, status, actorUserId, null],
      );
      await manager.query(`UPDATE research_publications SET updated_at = now() WHERE id = $1`, [
        id,
      ]);
      await this.revision(manager, id, actorUserId, `research.translation.${locale}`);
    });
    return this.get(id);
  }

  async reviewTranslation(reviewerUserId: string, id: string, locale: string) {
    await this.assertEditable(id);
    const [rows] = await this.dataSource.query<[Array<{ locale: string }>, number]>(
      `UPDATE research_translations SET status='reviewed', reviewer_user_id=$3, updated_at=now()
       WHERE research_publication_id=$1 AND locale=$2 RETURNING locale`,
      [id, locale, reviewerUserId],
    );
    if (!rows[0]) throw new NotFoundException('Research translation not found.');
    return this.get(id);
  }

  async addContributor(actorUserId: string, id: string, input: AddContributorDto) {
    await this.assertEditable(id);
    await this.dataSource.transaction(async (manager) => {
      await manager.query(
        `INSERT INTO research_contributors (
          id, research_publication_id, display_name, orcid, organization, contribution_role, position
        ) VALUES ($1,$2,$3,$4,$5,$6,
          (SELECT count(*) FROM research_contributors WHERE research_publication_id = $2))`,
        [
          randomUUID(),
          id,
          input.displayName.trim(),
          input.orcid ?? null,
          input.organization ?? null,
          input.contributionRole.trim(),
        ],
      );
      await this.revision(manager, id, actorUserId, 'research.contributor-added');
    });
    return this.get(id);
  }

  async attachMedia(actorUserId: string, id: string, input: AttachResearchMediaDto) {
    await this.assertEditable(id);
    const media = await this.dataSource.query(
      `SELECT id FROM media_assets WHERE id = $1 AND owner_user_id = $2 AND NOT map_upload AND NOT research_upload AND processing_status NOT IN ('rejected','archived')`,
      [input.mediaAssetId, actorUserId],
    );
    if (!media[0]) throw new NotFoundException('Media asset not found.');
    await this.dataSource.query(
      `INSERT INTO research_media (research_publication_id, media_asset_id, purpose)
       VALUES ($1,$2,$3) ON CONFLICT DO UPDATE SET purpose=EXCLUDED.purpose`,
      [id, input.mediaAssetId, input.purpose.trim()],
    );
    return { researchPublicationId: id, ...input };
  }

  async submit(actorUserId: string, id: string) {
    const issues = await this.publicationIssues(id);
    if (issues.length)
      throw new BadRequestException({ message: 'Research is not ready for review.', issues });
    await this.dataSource.transaction(async (manager) => {
      const row = await this.lock(manager, id);
      if (row.status !== 'draft')
        throw new ConflictException('Only draft research can enter review.');
      await manager.query(
        `UPDATE research_publications SET status='in_review', updated_at=now() WHERE id=$1`,
        [id],
      );
      await this.revision(manager, id, actorUserId, 'research.submitted-for-review');
    });
    return this.get(id);
  }

  async publish(reviewerUserId: string, id: string) {
    const issues = await this.publicationIssues(id);
    if (issues.length)
      throw new BadRequestException({ message: 'Research publication checks failed.', issues });
    await this.dataSource.transaction(async (manager) => {
      const row = await this.lock(manager, id);
      if (row.status !== 'in_review')
        throw new ConflictException('Only research in review can be published.');
      await manager.query(
        `UPDATE research_translations SET status='published', reviewer_user_id=$2, updated_at=now()
         WHERE research_publication_id=$1 AND status='reviewed'`,
        [id, reviewerUserId],
      );
      await manager.query(
        `UPDATE research_publications SET status='published', reviewed_by_user_id=$2,
          published_at=now(), updated_at=now() WHERE id=$1`,
        [id, reviewerUserId],
      );
      await this.revision(manager, id, reviewerUserId, 'research.published');
    });
    return this.get(id);
  }

  async archive(actorUserId: string, id: string, isAdmin = false, version?: number) {
    await this.dataSource.transaction(async (manager) => {
      const row = await this.lockManaged(manager, actorUserId, isAdmin, id, version);
      if (row.status === 'archived') return;
      await manager.query(
        `UPDATE research_publications SET status='archived', updated_at=now() WHERE id=$1`,
        [id],
      );
      await this.revision(manager, id, actorUserId, 'research.archived', row.status);
    });
    return this.get(id);
  }

  async restore(actorId: string, isAdmin: boolean, id: string, version?: number) {
    await this.dataSource.transaction(async (manager) => {
      const row = await this.lockManaged(manager, actorId, isAdmin, id, version);
      if (row.status !== 'archived')
        throw new ConflictException('Only archived research can be restored.');
      const [history] = await manager.query<Array<{ status: string }>>(
        `SELECT COALESCE(snapshot->>'archivedFrom', snapshot->'publication'->>'status') AS status
         FROM research_revisions WHERE research_publication_id=$1
           AND COALESCE(snapshot->>'archivedFrom', snapshot->'publication'->>'status') IN ('draft','in_review','published')
         ORDER BY revision DESC LIMIT 1`,
        [id],
      );
      const status = history?.status ?? (row.published_at ? 'published' : 'draft');
      if (status === 'published') {
        const [check] = await manager.query<Array<{ ready: boolean }>>(
          `SELECT p.reviewed_by_user_id IS NOT NULL
            AND EXISTS (SELECT 1 FROM research_translations t WHERE t.research_publication_id=p.id AND t.status='published' AND t.reviewer_user_id IS NOT NULL)
            AND EXISTS (SELECT 1 FROM research_contributors c WHERE c.research_publication_id=p.id)
            AND NOT EXISTS (SELECT 1 FROM research_media rm JOIN media_assets m ON m.id=rm.media_asset_id
                            WHERE rm.research_publication_id=p.id AND m.processing_status<>'approved')
            AND (s.id IS NULL OR ${hasOnlineDocument}) AS ready
           FROM research_publications p LEFT JOIN research_submissions s ON s.publication_id=p.id WHERE p.id=$1`,
          [id],
        );
        if (!check?.ready)
          throw new ConflictException(
            'The publication no longer meets the requirements for public reading.',
          );
      }
      await manager.query(
        `UPDATE research_publications SET status=$2, updated_at=now() WHERE id=$1`,
        [id, status],
      );
      await this.revision(manager, id, actorId, 'research.restored');
    });
    return this.managedItem(actorId, isAdmin, id);
  }

  async publishApprovedSubmission(
    manager: EntityManager,
    reviewerId: string,
    mediaAssetId: string,
    input: ResearchMetadataDto,
  ) {
    const id = randomUUID();
    const publicId = randomUUID();
    await manager.query(
      `INSERT INTO research_publications (id, stable_id, slug, owner_user_id, research_type, rights_statement)
       VALUES ($1,$2,$2::uuid::text,$3,$4,$5)`,
      [id, publicId, reviewerId, input.researchType, RESEARCH_PDF_RIGHTS],
    );
    await manager.query(
      `INSERT INTO research_translations (research_publication_id, locale, title, status, reviewer_user_id, abstract)
       VALUES ($1,'und',$2,'published',$3,$4)`,
      [id, input.title, reviewerId, input.summary || null],
    );
    await manager.query(
      `INSERT INTO research_contributors (id, research_publication_id, display_name, contribution_role)
       VALUES ($1,$2,$3,'author')`,
      [randomUUID(), id, input.author],
    );
    await manager.query(
      `INSERT INTO research_media (research_publication_id, media_asset_id, purpose)
       VALUES ($1,$2,'document')`,
      [id, mediaAssetId],
    );
    await manager.query(
      `UPDATE research_publications SET status = 'published', reviewed_by_user_id = $2,
        published_at = now(), updated_at = now() WHERE id = $1`,
      [id, reviewerId],
    );
    await this.revision(manager, id, reviewerId, 'research.submission-approved');
    return { id, publicId };
  }

  private async publicationIssues(id: string) {
    await this.find(id);
    const issues: Array<{ field: string; code: string; message: string }> = [];
    const counts = await this.dataSource.query(
      `SELECT
        (SELECT count(*)::int FROM research_translations WHERE research_publication_id=$1 AND status='reviewed'
          AND reviewer_user_id IS NOT NULL) AS translations,
        (SELECT count(*)::int FROM research_contributors WHERE research_publication_id=$1) AS contributors,
        (SELECT count(*)::int FROM research_media rm JOIN media_assets m ON m.id=rm.media_asset_id
          WHERE rm.research_publication_id=$1 AND m.processing_status <> 'approved') AS unsafe_media`,
      [id],
    );
    const count = counts[0] as { translations: number; contributors: number; unsafe_media: number };
    if (count.translations < 1)
      issues.push({
        field: 'translations',
        code: 'reviewed_required',
        message: 'At least one reviewed translation is required.',
      });
    if (count.contributors < 1)
      issues.push({
        field: 'contributors',
        code: 'required',
        message: 'At least one contributor is required.',
      });
    if (count.unsafe_media > 0)
      issues.push({
        field: 'media',
        code: 'not_approved',
        message: 'All attached documents and media must be approved.',
      });
    return issues;
  }

  private async assertEditable(id: string) {
    const row = await this.find(id);
    if (['published', 'archived'].includes(row.status))
      throw new ConflictException('Published or archived research is not directly editable.');
  }

  private async find(id: string): Promise<ResearchRow> {
    const rows = (await this.dataSource.query(
      `SELECT id, owner_user_id, status FROM research_publications WHERE id=$1`,
      [id],
    )) as unknown as ResearchRow[];
    if (!rows[0]) throw new NotFoundException('Research publication not found.');
    return rows[0];
  }

  private async lockManaged(
    manager: EntityManager,
    actorId: string,
    isAdmin: boolean,
    id: string,
    version?: number,
  ) {
    const row = await this.lock(manager, id);
    const [access] = await manager.query<Array<{ owner: string; version: number }>>(
      `SELECT COALESCE(s.submitter_id, p.owner_user_id) AS owner,
        COALESCE((SELECT max(revision) FROM research_revisions WHERE research_publication_id=p.id), 0) AS version
       FROM research_publications p LEFT JOIN research_submissions s ON s.publication_id=p.id WHERE p.id=$1`,
      [id],
    );
    if (!isAdmin && access?.owner !== actorId)
      throw new ForbiddenException(
        'Only the owner or an administrator can manage this publication.',
      );
    if (version !== undefined && version !== access?.version)
      throw new ConflictException(
        'This publication changed. Reload it before making further changes.',
      );
    return row;
  }

  private async lock(manager: EntityManager, id: string): Promise<ResearchRow> {
    const rows = (await manager.query(
      `SELECT id, owner_user_id, status, published_at FROM research_publications WHERE id=$1 FOR UPDATE`,
      [id],
    )) as unknown as ResearchRow[];
    if (!rows[0]) throw new NotFoundException('Research publication not found.');
    return rows[0];
  }

  private async revision(
    manager: EntityManager,
    id: string,
    actorUserId: string,
    reason: string,
    archivedFrom?: string,
  ) {
    await manager.query(
      `INSERT INTO research_revisions (research_publication_id, revision, snapshot, reason, actor_user_id)
       SELECT p.id, COALESCE((SELECT max(revision)+1 FROM research_revisions WHERE research_publication_id=p.id),1),
         jsonb_build_object('publication',to_jsonb(p),'translations',COALESCE((SELECT jsonb_agg(t) FROM research_translations t WHERE t.research_publication_id=p.id),'[]'::jsonb),'contributors',COALESCE((SELECT jsonb_agg(c) FROM research_contributors c WHERE c.research_publication_id=p.id),'[]'::jsonb))
           || CASE WHEN $4::text IS NULL THEN '{}'::jsonb ELSE jsonb_build_object('archivedFrom',$4::text) END,
         $2,$3 FROM research_publications p WHERE p.id=$1`,
      [id, reason, actorUserId, archivedFrom ?? null],
    );
  }
}
