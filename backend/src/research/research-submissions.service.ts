import {
  ConflictException,
  ForbiddenException,
  HttpException,
  HttpStatus,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import { DataSource, EntityManager } from 'typeorm';
import { UserRole } from '../identity/access-control';
import { AuthContext } from '../identity/auth-context';
import { MediaService } from '../media/media.service';
import {
  PublicResearchCatalogueDto,
  ResearchMetadataDto,
  ResearchSubmissionMetadataDto,
  ResearchUploadDto,
} from './dto/research-submission.dto';
import { ResearchService } from './research.service';

const PAGE_SIZE = 20;
const DAILY_ATTEMPTS = 5;
const currentAttempt =
  'NOT EXISTS (SELECT 1 FROM research_submissions newer WHERE newer.previous_id = s.id)';
const eligiblePdf = `m.research_upload AND m.processing_status = 'approved' AND m.scanner_result = 'clean'
  AND m.detected_content_type = 'application/pdf' AND btrim(m.rights_statement) <> ''`;
const pageCount = `SELECT count(*)::int FROM media_derivatives d WHERE d.media_asset_id = m.id
  AND d.derivative_kind = 'page' AND d.content_type = 'image/webp'`;
const cleanPages = `(${eligiblePdf}) AND (${pageCount}) > 0`;
const readyForReview = `s.decision IS NULL AND ${currentAttempt} AND ${cleanPages}`;
const reviewAccess = `(s.decision = 'rejected' OR (s.decision IS NULL AND ${currentAttempt}))`;
const reusablePdf = `s.decision IS NOT DISTINCT FROM 'rejected' AND m.owner_user_id = s.submitter_id AND ${cleanPages}`;
const submissionListFields = `s.id, s.title, s.research_type AS "researchType", s.author, s.summary,
  s.created_at AS "createdAt", s.feedback, s.decision, m.processing_status AS "mediaStatus",
  CASE WHEN ${eligiblePdf} THEN (${pageCount}) ELSE 0 END AS "pageCount",
  CASE WHEN p.status = 'published' AND ${cleanPages} AND p.rights_statement = m.rights_statement
    THEN p.stable_id END AS "publicId", p.status AS "publicationStatus"`;

interface Attempt {
  id: string;
  assetId: string;
  mediaStatus: string;
  canReview: boolean;
  uploadExpired: boolean;
  decision: 'approved' | 'rejected' | null;
  summary: string | null;
  canReusePdf: boolean;
}

export interface SubmissionListItem extends ResearchMetadataDto {
  id: string;
  createdAt: Date;
  feedback: string | null;
  decision: Attempt['decision'];
  mediaStatus: string;
  pageCount: number;
  publicId: string | null;
  publicationStatus: 'published' | 'archived' | null;
}

export interface PublicResearchItem extends ResearchMetadataDto {
  publicId: string;
  publishedAt: Date;
  pageCount: number;
}

export interface PublicResearchDetail extends PublicResearchItem {
  licence: string | null;
  version: number;
}

export interface OwnSubmissionItem extends SubmissionListItem {
  canReusePdf: boolean;
}

export interface ReviewSubmissionItem extends SubmissionListItem {
  submitter: { name: string | null; email: string | null };
}

const reviewFields = `${submissionListFields}, jsonb_build_object('name', u.display_name, 'email', u.email) AS submitter`;

const publicFrom = `FROM research_submissions s
  JOIN research_publications p ON p.id = s.publication_id AND p.status = 'published'
  JOIN research_translations t ON t.research_publication_id = p.id AND t.locale = 'und' AND t.status = 'published'
  JOIN research_contributors c ON c.research_publication_id = p.id AND c.position = 0 AND c.contribution_role = 'author'
  JOIN research_media rm ON rm.research_publication_id = p.id AND rm.media_asset_id = s.media_asset_id AND rm.purpose = 'document'
  JOIN media_assets m ON m.id = rm.media_asset_id AND m.rights_statement = p.rights_statement`;
const publicFields = `p.stable_id AS "publicId", t.title, p.research_type AS "researchType", c.display_name AS author,
  p.published_at AS "publishedAt", (${pageCount}) AS "pageCount"`;
const catalogueOrders = {
  newest: '"publishedAt" DESC, "publicId"',
  oldest: '"publishedAt", "publicId"',
  title: 'lower(title), "publicId"',
};

@Injectable()
export class ResearchSubmissionsService {
  constructor(
    private readonly dataSource: DataSource,
    private readonly media: MediaService,
    private readonly research: ResearchService,
  ) {}

  async start(auth: AuthContext, input: ResearchUploadDto, previousId?: string) {
    const userId = auth.user.id;
    return this.dataSource.transaction(async (manager) => {
      await this.lockSubmitter(manager, userId);
      let summary = input.summary;
      if (previousId) {
        const previous = await this.lockCurrent(manager, previousId, userId);
        const replaceable = ['pending', 'failed', 'rejected', 'archived'].includes(
          previous.mediaStatus,
        );
        if (!(previous.decision === 'rejected' || (previous.decision === null && replaceable))) {
          throw new ConflictException('Only returned or incomplete submissions can be replaced.');
        }
        if (summary === undefined) summary = previous.summary;
      }
      await this.checkQuota(manager, userId);
      const upload = await this.media.initiateResearchUpload(userId, input, manager);
      const id = await this.recordAttempt(
        manager,
        userId,
        upload.mediaAssetId,
        { ...input, summary },
        previousId,
      );
      return { id, uploadUrl: upload.uploadUrl, requiredHeaders: upload.requiredHeaders };
    });
  }

  async resubmitExisting(
    auth: AuthContext,
    previousId: string,
    input: ResearchSubmissionMetadataDto,
  ) {
    const userId = auth.user.id;
    return this.dataSource.transaction(async (manager) => {
      await this.lockSubmitter(manager, userId);
      const previous = await this.lockCurrent(manager, previousId, userId);
      if (!previous.canReusePdf) {
        throw new ConflictException(
          'The current PDF is unavailable for reuse. Choose a replacement PDF.',
        );
      }
      await this.checkQuota(manager, userId);
      const summary = input.summary === undefined ? previous.summary : input.summary;
      return {
        id: await this.recordAttempt(
          manager,
          userId,
          previous.assetId,
          { ...input, summary },
          previousId,
        ),
      };
    });
  }

  async confirm(auth: AuthContext, id: string) {
    await this.dataSource.transaction(async (manager) => {
      const attempt = await this.lockCurrent(manager, id, auth.user.id);
      if (['quarantined', 'processing', 'approved'].includes(attempt.mediaStatus)) return;
      if (attempt.mediaStatus !== 'pending' || attempt.uploadExpired) {
        throw new ConflictException(
          'This upload can no longer be verified. Replace the PDF and try again.',
        );
      }
      await this.media.confirm(auth.user.id, attempt.assetId, true);
    });
    return { id };
  }

  async listOwn(auth: AuthContext, offset: number) {
    const rows = await this.dataSource.query<OwnSubmissionItem[]>(
      `SELECT ${submissionListFields}, (${reusablePdf}) AS "canReusePdf" FROM research_submissions s
       JOIN media_assets m ON m.id = s.media_asset_id
       LEFT JOIN research_publications p ON p.id = s.publication_id
       WHERE s.submitter_id = $1 AND ${currentAttempt}
       ORDER BY s.created_at DESC, s.id LIMIT $2 OFFSET $3`,
      [auth.user.id, PAGE_SIZE + 1, offset],
    );
    return this.paginate(rows);
  }

  async getOwn(auth: AuthContext, id: string) {
    const [item] = await this.dataSource.query<OwnSubmissionItem[]>(
      `SELECT ${submissionListFields}, (${reusablePdf}) AS "canReusePdf" FROM research_submissions s
       JOIN media_assets m ON m.id = s.media_asset_id
       LEFT JOIN research_publications p ON p.id = s.publication_id
       WHERE s.submitter_id = $1 AND s.id = $2 AND ${currentAttempt}`,
      [auth.user.id, id],
    );
    if (!item) throw new NotFoundException('Research submission not found.');
    return item;
  }

  async listReview(auth: AuthContext, offset: number) {
    this.assertAdmin(auth);
    const rows = await this.dataSource.query<ReviewSubmissionItem[]>(
      `SELECT ${reviewFields} FROM research_submissions s
       JOIN users u ON u.id = s.submitter_id
       JOIN media_assets m ON m.id = s.media_asset_id
       LEFT JOIN research_publications p ON p.id = s.publication_id
       WHERE ${readyForReview}
       ORDER BY s.created_at, s.id LIMIT $1 OFFSET $2`,
      [PAGE_SIZE + 1, offset],
    );
    return this.paginate(rows);
  }

  async getReview(auth: AuthContext, id: string) {
    this.assertAdmin(auth);
    const [item] = await this.dataSource.query<ReviewSubmissionItem[]>(
      `SELECT ${reviewFields} FROM research_submissions s
       JOIN users u ON u.id = s.submitter_id
       JOIN media_assets m ON m.id = s.media_asset_id
       LEFT JOIN research_publications p ON p.id = s.publication_id
       WHERE s.id = $1 AND ${reviewAccess} AND ${cleanPages}`,
      [id],
    );
    if (!item) throw new NotFoundException('Research submission is not ready for review.');
    return item;
  }

  async approve(auth: AuthContext, id: string, input: ResearchMetadataDto) {
    this.assertAdmin(auth);
    return this.dataSource.transaction(async (manager) => {
      const attempt = await this.lockCurrent(manager, id);
      this.assertReviewable(attempt);
      const publication = await this.research.publishApprovedSubmission(
        manager,
        auth.user.id,
        attempt.assetId,
        { ...input, summary: input.summary === undefined ? attempt.summary : input.summary },
      );
      await manager.query(
        `UPDATE research_submissions SET decision = 'approved', reviewer_id = $2,
          reviewed_at = now(), publication_id = $3 WHERE id = $1`,
        [id, auth.user.id, publication.id],
      );
      return { publicId: publication.publicId };
    });
  }

  async reject(auth: AuthContext, id: string, feedback: string) {
    this.assertAdmin(auth);
    await this.dataSource.transaction(async (manager) => {
      const attempt = await this.lockCurrent(manager, id);
      this.assertReviewable(attempt);
      await manager.query(
        `UPDATE research_submissions SET decision = 'rejected', reviewer_id = $2,
          reviewed_at = now(), feedback = $3 WHERE id = $1`,
        [id, auth.user.id, feedback],
      );
    });
    return { id };
  }

  async reviewPage(auth: AuthContext, id: string, page: number, prepare: boolean, format?: 'text') {
    this.assertAdmin(auth);
    const [row] = await this.dataSource.query<Array<{ assetId: string }>>(
      `SELECT m.id AS "assetId" FROM research_submissions s JOIN media_assets m ON m.id = s.media_asset_id
       WHERE s.id = $1 AND ${reviewAccess} AND ${eligiblePdf}`,
      [id],
    );
    if (!row) throw new NotFoundException('Research page not found.');
    return this.readPage(row.assetId, page, prepare, format);
  }

  async ownPage(auth: AuthContext, id: string, page: number, prepare: boolean, format?: 'text') {
    const [row] = await this.dataSource.query<Array<{ assetId: string }>>(
      `SELECT m.id AS "assetId" FROM research_submissions s JOIN media_assets m ON m.id = s.media_asset_id
       WHERE s.id = $1 AND s.submitter_id = $2 AND m.owner_user_id = s.submitter_id AND ${eligiblePdf}`,
      [id, auth.user.id],
    );
    if (!row) throw new NotFoundException('Research page not found.');
    return this.readPage(row.assetId, page, prepare, format);
  }

  async listPublic(q: string, offset: number) {
    const rows = await this.dataSource.query<PublicResearchItem[]>(
      `SELECT ${publicFields}, t.abstract AS summary ${publicFrom}
       WHERE ${cleanPages} AND ($1 = '' OR strpos(lower(concat_ws(' ', t.title, p.research_type, c.display_name)), lower($1)) > 0)
       ORDER BY p.published_at DESC, p.stable_id LIMIT $2 OFFSET $3`,
      [q, PAGE_SIZE + 1, offset],
    );
    return this.paginate(rows);
  }

  async publicCatalogue({ q, type, sort, offset }: PublicResearchCatalogueDto) {
    const order = catalogueOrders[sort];
    const [catalogue] = await this.dataSource.query<
      Array<{
        items: PublicResearchItem[];
        total: number;
        catalogueTotal: number;
        types: Array<{ label: string; count: number }>;
      }>
    >(
      `WITH eligible AS (
         SELECT ${publicFields} ${publicFrom} WHERE ${cleanPages}
       ), filtered AS (
         SELECT * FROM eligible
         WHERE ($1 = '' OR strpos(lower(concat_ws(' ', title, "researchType", author)), lower($1)) > 0)
           AND ($2 = '' OR lower(btrim("researchType")) = lower($2))
       ), types AS (
         SELECT min(btrim("researchType")) AS label, count(*)::int AS count
         FROM eligible WHERE btrim("researchType") <> ''
         GROUP BY lower(btrim("researchType"))
       )
       SELECT (SELECT count(*)::int FROM eligible) AS "catalogueTotal",
         (SELECT count(*)::int FROM filtered) AS total,
         (SELECT coalesce(jsonb_agg(types ORDER BY lower(label)), '[]'::jsonb) FROM types) AS types,
         (SELECT coalesce(jsonb_agg(item ORDER BY ${order}), '[]'::jsonb)
          FROM (SELECT * FROM filtered ORDER BY ${order} LIMIT $3 OFFSET $4) item) AS items`,
      [q, type, PAGE_SIZE, offset],
    );
    return catalogue;
  }

  async getPublic(publicId: string) {
    const [row] = await this.dataSource.query<PublicResearchDetail[]>(
      `SELECT ${publicFields}, t.abstract AS summary, m.licence,
         COALESCE((SELECT max(revision) FROM research_revisions WHERE research_publication_id = p.id), 0)::int AS version
       ${publicFrom} WHERE p.stable_id = $1 AND ${cleanPages}`,
      [publicId],
    );
    if (!row) throw new NotFoundException('Published research not found.');
    return row;
  }

  async publicPage(publicId: string, page: number, prepare: boolean, format?: 'text') {
    const [row] = await this.dataSource.query<Array<{ assetId: string }>>(
      `SELECT m.id AS "assetId" ${publicFrom} WHERE p.stable_id = $1 AND ${eligiblePdf}`,
      [publicId],
    );
    if (!row) throw new NotFoundException('Research page not found.');
    return this.readPage(row.assetId, page, prepare, format);
  }

  private readPage(assetId: string, page: number, prepare: boolean, format?: 'text') {
    return format === 'text'
      ? this.media.inlineResearchText(assetId, page)
      : this.media.inlineResearchPage(assetId, page, prepare);
  }

  private async lockSubmitter(manager: EntityManager, userId: string) {
    // Serialize quota and revision checks across browser tabs and API instances.
    await manager.query(`SELECT pg_advisory_xact_lock(hashtextextended($1, 0))`, [
      `research-submission:${userId}`,
    ]);
  }

  private async checkQuota(manager: EntityManager, userId: string) {
    const [quota] = await manager.query<Array<{ attempts: number }>>(
      `SELECT count(*)::int AS attempts FROM research_submissions
       WHERE submitter_id = $1 AND created_at > now() - interval '24 hours'`,
      [userId],
    );
    if ((quota?.attempts ?? 0) >= DAILY_ATTEMPTS) {
      throw new HttpException(
        'You can send up to five research submissions per 24 hours. Try again later.',
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }
  }

  private async recordAttempt(
    manager: EntityManager,
    userId: string,
    assetId: string,
    input: ResearchMetadataDto,
    previousId?: string,
  ) {
    const id = randomUUID();
    await manager.query(
      `INSERT INTO research_submissions (id, submitter_id, media_asset_id, previous_id, title, research_type, author, summary)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8)`,
      [
        id,
        userId,
        assetId,
        previousId ?? null,
        input.title,
        input.researchType,
        input.author,
        input.summary || null,
      ],
    );
    return id;
  }

  private async lockCurrent(manager: EntityManager, id: string, ownerId?: string) {
    const [attempt] = await manager.query<Attempt[]>(
      `SELECT s.id, s.media_asset_id AS "assetId", s.decision, s.summary,
        m.processing_status AS "mediaStatus", (${cleanPages}) AS "canReview",
        (${reusablePdf}) AS "canReusePdf",
        s.created_at < now() - interval '15 minutes' AS "uploadExpired"
       FROM research_submissions s JOIN media_assets m ON m.id = s.media_asset_id
       WHERE s.id = $1 AND ($2::uuid IS NULL OR s.submitter_id = $2) FOR UPDATE OF s`,
      [id, ownerId ?? null],
    );
    if (!attempt) throw new NotFoundException('Research submission not found.');
    const [replacement] = await manager.query<Array<{ id: string }>>(
      `SELECT id FROM research_submissions WHERE previous_id = $1`,
      [id],
    );
    if (replacement)
      throw new ConflictException('This attempt has already been replaced. Refresh the list.');
    return attempt;
  }

  private assertAdmin(auth: AuthContext) {
    if (auth.user.role !== UserRole.ADMIN)
      throw new ForbiddenException('Only administrators can review research submissions.');
  }

  private assertReviewable(attempt: Attempt) {
    if (attempt.decision || !attempt.canReview)
      throw new ConflictException(
        'This submission is no longer ready for review. Refresh the list.',
      );
  }

  private paginate<T>(rows: T[]) {
    return { items: rows.slice(0, PAGE_SIZE), hasMore: rows.length > PAGE_SIZE };
  }
}
