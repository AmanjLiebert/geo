import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import { DataSource } from 'typeorm';
import { UserRole } from '../identity/access-control';
import type { AuthContext } from '../identity/auth-context';
import type {
  ManagedMapListQueryDto,
  MapListQueryDto,
  PublicMapListQueryDto,
  SaveMapEntryDto,
} from './dto/visitor-map.dto';

type MediaKind = 'image' | 'video' | 'document';
type RecordOption = { id: string; title: string; status: string; summary: string | null };
type LocationOption = {
  id: string;
  label: string;
  latitude: number;
  longitude: number;
  approximate: boolean;
};
type AttachmentOption = {
  id: string;
  label: string;
  kind: 'image' | 'video';
  status: string;
  primary: boolean;
  description: string | null;
};
type MapRow = {
  id: string;
  place_name: string;
  description: string | null;
  latitude: number;
  longitude: number;
  approximate: boolean;
  record_public_id: string | null;
  category_slug: string | null;
  record_slug: string | null;
  record_title: string | null;
  media_id: string | null;
  media_kind: MediaKind | null;
  media_alt: string | null;
  media_credit: string | null;
  media_licence: string | null;
  page_count: number;
  total?: number;
};

const publicPoint = (geometry: string) =>
  `CASE WHEN ST_GeometryType(${geometry}) = 'ST_Point' THEN ${geometry} END`;
const recordPoint = publicPoint('l.geometry');
const locationPoint = publicPoint('geometry');

const publicRecords = `
  SELECT r.id, r.stable_id, r.slug, c.slug AS category_slug, t.title, t.summary
  FROM scientific_records r
  JOIN categories c ON c.id = r.category_id AND c.status = 'active' AND c.publication_status = 'published'
  LEFT JOIN categories p ON p.id = c.parent_id
  JOIN record_translations t ON t.record_id = r.id AND t.locale = 'en' AND t.status = 'published'
  JOIN category_translations ct ON ct.category_id = c.id AND ct.locale = 'en'
  JOIN record_types rt ON rt.id = r.record_type_id AND rt.status = 'active'
  JOIN record_type_translations rtt ON rtt.record_type_id = rt.id AND rtt.locale = 'en'
  WHERE r.status = 'published'
    AND (p.id IS NULL OR (p.status = 'active' AND p.publication_status = 'published'))
`;

// The same projection gates listing, publishing and subsequent media requests.
// Record coordinates come solely from the public view, including for empty or revoked geometry.
const publicEntries = `
  WITH public_records AS (${publicRecords}), eligible AS (
    SELECT e.id, e.updated_at, e.place_name,
      COALESCE(e.description, attachment.description, attachment.caption, r.summary) AS description,
      CASE WHEN e.record_id IS NULL THEN e.latitude ELSE ST_Y(${recordPoint}) END AS latitude,
      CASE WHEN e.record_id IS NULL THEN e.longitude ELSE ST_X(${recordPoint}) END AS longitude,
      CASE WHEN e.record_id IS NULL THEN e.approximate ELSE l.visibility = 'approximate' END AS approximate,
      r.stable_id AS record_public_id, r.category_slug, r.slug AS record_slug, r.title AS record_title,
      m.id AS media_id, m.media_kind,
      COALESCE(attachment.alt_text, attachment.description, attachment.caption, e.description) AS media_alt,
      m.credit AS media_credit, m.licence AS media_licence,
      CASE WHEN m.media_kind = 'document' THEN (
        SELECT count(*)::int FROM media_derivatives d
        WHERE d.media_asset_id = m.id AND d.derivative_kind = 'page'
      ) ELSE 0 END AS page_count
    FROM visitor_map_entries e
    LEFT JOIN public_records r ON r.id = e.record_id
    LEFT JOIN public_record_locations l ON l.id = e.record_location_id AND l.record_id = r.id
      AND l.visibility IN ('public', 'approximate') AND ST_GeometryType(l.geometry) = 'ST_Point'
    LEFT JOIN record_media attachment ON attachment.record_id = r.id
      AND (attachment.media_asset_id = e.media_asset_id OR (e.media_asset_id IS NULL AND attachment.is_primary))
    LEFT JOIN media_assets m ON m.id = coalesce(e.media_asset_id, attachment.media_asset_id)
      AND m.processing_status = 'approved' AND btrim(m.rights_statement) <> ''
      AND (
        (m.media_kind = 'image' AND EXISTS (
          SELECT 1 FROM media_derivatives d WHERE d.media_asset_id = m.id AND d.derivative_kind IN ('display', 'thumbnail')
        ))
        OR (m.media_kind = 'video' AND m.derivative_storage_key LIKE 'processed/%'
          AND strpos(m.derivative_storage_key, '..') = 0)
        OR (m.media_kind = 'document' AND EXISTS (
          SELECT 1 FROM media_derivatives d WHERE d.media_asset_id = m.id AND d.derivative_kind = 'page'
        ))
      )
    WHERE e.published AND (
      (e.record_id IS NULL AND m.map_upload AND m.owner_user_id = e.owner_user_id)
      OR (r.id IS NOT NULL AND l.geometry IS NOT NULL AND NOT ST_IsEmpty(l.geometry)
        AND ST_Y(${recordPoint}) BETWEEN -85 AND 85 AND ST_X(${recordPoint}) BETWEEN -180 AND 180
        AND (e.media_asset_id IS NULL OR (attachment.media_asset_id IS NOT NULL AND m.media_kind IN ('image', 'video'))))
    )
  )
`;

function pagination(query: MapListQueryDto) {
  return [query.limit ?? 24, query.offset ?? 0, query.q?.trim() ?? ''] as const;
}

@Injectable()
export class VisitorMapService {
  constructor(private readonly database: DataSource) {}

  async listPublic(query: PublicMapListQueryDto) {
    const [limit, offset, q] = pagination(query);
    const [west = NaN, south = NaN, east = NaN, north = NaN] =
      query.bounds?.split(',').map(Number) ?? [];
    if (
      query.bounds &&
      (![west, east].every((value) => Number.isFinite(value) && Math.abs(value) <= 180) ||
        ![south, north].every((value) => Number.isFinite(value) && Math.abs(value) <= 85) ||
        south >= north ||
        west === east)
    )
      throw new BadRequestException('Invalid map bounds.');
    const rows = await this.database.query<MapRow[]>(
      `${publicEntries} SELECT *, count(*) OVER ()::int AS total FROM eligible
       WHERE strpos(lower(concat_ws(' ', place_name, record_title, description)), lower($3)) > 0
         AND ($4::text IS NULL OR ($4 = 'record' AND record_public_id IS NOT NULL) OR media_kind = $4)
         AND ($5::uuid IS NULL OR id = $5)
         AND ($6::float8 IS NULL OR (
           latitude BETWEEN $7 AND $9
           AND CASE WHEN $6 < $8 THEN longitude BETWEEN $6 AND $8
                    ELSE longitude >= $6 OR longitude <= $8 END
         ))
       ORDER BY CASE WHEN $10::boolean THEN lower(place_name) END,
         updated_at DESC, id LIMIT $1 OFFSET $2`,
      [
        limit + 1,
        offset,
        q,
        query.content ?? null,
        query.entry ?? null,
        query.bounds ? west : null,
        query.bounds ? south : null,
        query.bounds ? east : null,
        query.bounds ? north : null,
        query.sort === 'name',
      ],
    );
    return {
      items: rows.slice(0, limit).map((row) => ({
        id: row.id,
        placeName: row.place_name,
        description: row.description,
        latitude: row.latitude,
        longitude: row.longitude,
        approximate: row.approximate,
        record: row.record_public_id
          ? {
              publicId: row.record_public_id,
              slug: row.record_slug,
              categorySlug: row.category_slug,
              title: row.record_title,
            }
          : null,
        media: row.media_kind
          ? {
              kind: row.media_kind,
              alt: row.media_alt,
              credit: row.media_credit,
              licence: row.media_licence,
              pageCount: row.page_count,
            }
          : null,
      })),
      hasMore: rows.length > limit,
      total: rows[0]?.total ?? (offset === 0 ? 0 : undefined),
    };
  }

  async publicMedia(id: string, kind: MediaKind) {
    const [row] = await this.database.query<Array<{ media_id: string }>>(
      `${publicEntries} SELECT media_id FROM eligible WHERE id = $1 AND media_kind = $2`,
      [id, kind],
    );
    if (!row) throw new NotFoundException('Published map media not found.');
    return row.media_id;
  }

  async listManaged(auth: AuthContext, query: ManagedMapListQueryDto) {
    const [limit, offset, q] = pagination(query);
    const rows = await this.database.query<unknown[]>(
      `${publicEntries}
       SELECT e.id, e.record_id AS "recordId", e.record_location_id AS "locationId", e.media_asset_id AS "mediaId",
         e.place_name AS "placeName", e.description, e.latitude, e.longitude, e.approximate, e.published,
         (p.id IS NOT NULL) AS "visible",
         CASE WHEN e.record_id IS NULL OR rm.media_asset_id IS NOT NULL THEN m.processing_status END AS "mediaStatus",
         CASE WHEN e.record_id IS NULL OR rm.media_asset_id IS NOT NULL THEN m.media_kind END AS "mediaKind",
         CASE WHEN e.record_id IS NULL OR rm.media_asset_id IS NOT NULL THEN m.original_filename END AS "filename",
         t.title AS "recordTitle"
       FROM visitor_map_entries e
       LEFT JOIN scientific_records r ON r.id = e.record_id AND (r.owner_user_id = $1 OR $2::boolean)
       LEFT JOIN record_translations t ON t.record_id = r.id AND t.locale = 'en'
       LEFT JOIN record_media rm ON rm.record_id = r.id AND rm.media_asset_id = e.media_asset_id
       LEFT JOIN media_assets m ON m.id = e.media_asset_id
       LEFT JOIN eligible p ON p.id = e.id
       WHERE (e.owner_user_id = $1 OR $2::boolean)
         AND strpos(lower(concat_ws(' ', e.place_name, t.title)), lower($5)) > 0
         AND CASE $6::text
           WHEN 'published' THEN p.id IS NOT NULL
           WHEN 'draft' THEN NOT e.published
           WHEN 'unavailable' THEN e.published AND p.id IS NULL
           ELSE true
         END
       ORDER BY e.updated_at DESC, e.id LIMIT $3 OFFSET $4`,
      [auth.user.id, auth.user.role === UserRole.ADMIN, limit + 1, offset, q, query.status ?? null],
    );
    return { items: rows.slice(0, limit), hasMore: rows.length > limit };
  }

  async records(auth: AuthContext, query: MapListQueryDto) {
    const [limit, offset, q] = pagination(query);
    const rows = await this.database.query<RecordOption[]>(
      `SELECT r.id, t.title, r.status, t.summary
       FROM scientific_records r JOIN record_translations t ON t.record_id = r.id AND t.locale = 'en'
       WHERE (r.owner_user_id = $1 OR $2::boolean) AND r.status <> 'archived'
         AND strpos(lower(t.title), lower($5)) > 0
       ORDER BY r.updated_at DESC, r.id LIMIT $3 OFFSET $4`,
      [auth.user.id, auth.user.role === UserRole.ADMIN, limit + 1, offset, q],
    );
    return { items: rows.slice(0, limit), hasMore: rows.length > limit };
  }

  async recordOptions(auth: AuthContext, recordId: string) {
    const [record] = await this.database.query<RecordOption[]>(
      `SELECT r.id, t.title, r.status, t.summary
       FROM scientific_records r JOIN record_translations t ON t.record_id = r.id AND t.locale = 'en'
       WHERE r.id = $1 AND (r.owner_user_id = $2 OR $3::boolean)`,
      [recordId, auth.user.id, auth.user.role === UserRole.ADMIN],
    );
    if (!record) throw new NotFoundException('Record not found.');
    const [locations, attachments] = await Promise.all([
      this.database.query<LocationOption[]>(
        `SELECT id, COALESCE(label, region_label, 'Saved location') AS label,
           ST_Y(${locationPoint}) AS latitude, ST_X(${locationPoint}) AS longitude, visibility = 'approximate' AS approximate
         FROM public_record_locations WHERE record_id = $1 AND visibility IN ('public', 'approximate')
           AND ST_GeometryType(geometry) = 'ST_Point' AND NOT ST_IsEmpty(geometry)
           AND ST_Y(${locationPoint}) BETWEEN -85 AND 85 AND ST_X(${locationPoint}) BETWEEN -180 AND 180
         ORDER BY label, id`,
        [recordId],
      ),
      this.database.query<AttachmentOption[]>(
        `SELECT m.id, COALESCE(rm.caption, rm.description, m.original_filename) AS label,
           m.media_kind AS kind, m.processing_status AS status, rm.is_primary AS "primary",
           COALESCE(rm.description, rm.caption) AS description
         FROM record_media rm JOIN media_assets m ON m.id = rm.media_asset_id
         WHERE rm.record_id = $1 AND m.media_kind IN ('image', 'video')
           AND m.processing_status NOT IN ('rejected', 'archived', 'failed')
         ORDER BY rm.is_primary DESC, rm.position, m.id`,
        [recordId],
      ),
    ]);
    return { record, locations, attachments };
  }

  async save(auth: AuthContext, input: SaveMapEntryDto, entryId?: string) {
    const id = entryId ?? randomUUID();
    const admin = auth.user.role === UserRole.ADMIN;
    const placeName = input.placeName.trim();
    const description = input.description?.trim() || null;
    if (!placeName) throw new BadRequestException('Enter a place name.');
    return this.database.transaction(async (manager) => {
      let owner = auth.user.id;
      if (entryId) {
        const [existing] = await manager.query<Array<{ owner_user_id: string }>>(
          `SELECT owner_user_id FROM visitor_map_entries WHERE id = $1
           AND (owner_user_id = $2 OR $3::boolean) FOR UPDATE`,
          [id, owner, admin],
        );
        if (!existing) throw new NotFoundException('Map entry not found.');
        owner = existing.owner_user_id;
      }

      if (input.recordId) {
        if (
          !input.locationId ||
          input.latitude != null ||
          input.longitude != null ||
          input.approximate
        ) {
          throw new BadRequestException('Choose a saved public location for this record.');
        }
        const [location] = await manager.query<unknown[]>(
          `SELECT l.id FROM public_record_locations l JOIN scientific_records r ON r.id = l.record_id
           WHERE l.id = $1 AND r.id = $2 AND (r.owner_user_id = $3 OR $4::boolean)
             AND r.status <> 'archived' AND l.visibility IN ('public', 'approximate')
             AND ST_GeometryType(l.geometry) = 'ST_Point' AND NOT ST_IsEmpty(l.geometry)
             AND ST_Y(${recordPoint}) BETWEEN -85 AND 85 AND ST_X(${recordPoint}) BETWEEN -180 AND 180`,
          [input.locationId, input.recordId, auth.user.id, admin],
        );
        if (!location)
          throw new BadRequestException('Choose a saved public location for this record.');
        if (input.mediaId) {
          const [attachment] = await manager.query<unknown[]>(
            `SELECT m.id FROM record_media rm JOIN media_assets m ON m.id = rm.media_asset_id
             WHERE rm.record_id = $1 AND m.id = $2 AND m.media_kind IN ('image', 'video')
               AND m.processing_status NOT IN ('rejected', 'archived', 'failed')`,
            [input.recordId, input.mediaId],
          );
          if (!attachment)
            throw new BadRequestException('Choose an available photo or video from this record.');
        }
      } else {
        if (
          input.locationId ||
          !input.mediaId ||
          input.latitude == null ||
          input.longitude == null ||
          !description
        ) {
          throw new BadRequestException(
            'Choose a file, add a public pin, and describe its geological context.',
          );
        }
        const [upload] = await manager.query<unknown[]>(
          `SELECT id FROM media_assets WHERE id = $1 AND owner_user_id = $2 AND map_upload
           AND processing_status NOT IN ('pending', 'rejected', 'archived', 'failed')`,
          [input.mediaId, owner],
        );
        if (!upload)
          throw new BadRequestException('Choose a field upload from your map workspace.');
      }

      const args = [
        id,
        owner,
        input.recordId ?? null,
        input.locationId ?? null,
        input.mediaId ?? null,
        placeName,
        description,
        input.latitude ?? null,
        input.longitude ?? null,
        input.approximate ?? false,
        input.published,
      ];
      if (entryId) {
        await manager.query(
          `UPDATE visitor_map_entries SET owner_user_id = $2, record_id = $3, record_location_id = $4, media_asset_id = $5,
             place_name = $6, description = $7, latitude = $8, longitude = $9, approximate = $10, published = $11, updated_at = now()
           WHERE id = $1`,
          args,
        );
      } else {
        await manager.query(
          `INSERT INTO visitor_map_entries (id, owner_user_id, record_id, record_location_id, media_asset_id, place_name,
             description, latitude, longitude, approximate, published)
           VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11)`,
          args,
        );
      }
      if (input.published) {
        const [ready] = await manager.query<unknown[]>(
          `${publicEntries} SELECT id FROM eligible WHERE id = $1`,
          [id],
        );
        if (!ready)
          throw new BadRequestException(
            'Publish the record and wait for any selected file to finish processing before publishing this map entry.',
          );
      }
      await this.audit(manager, auth.user.id, id, input.published ? 'published' : 'saved');
      return { id };
    });
  }

  async hide(auth: AuthContext, id: string) {
    return this.database.transaction(async (manager) => {
      const [entry] = await manager.query<Array<{ id: string }>>(
        `WITH changed AS (
           UPDATE visitor_map_entries SET published = false, updated_at = now()
           WHERE id = $1 AND (owner_user_id = $2 OR $3::boolean) RETURNING id
         ) SELECT id FROM changed`,
        [id, auth.user.id, auth.user.role === UserRole.ADMIN],
      );
      if (!entry) throw new NotFoundException('Map entry not found.');
      await this.audit(manager, auth.user.id, id, 'hidden');
      return { id };
    });
  }

  private async audit(
    manager: import('typeorm').EntityManager,
    actor: string,
    id: string,
    action: string,
  ) {
    await manager.query(
      `INSERT INTO content_audit_events (actor_user_id, action, target_type, target_id, metadata)
       VALUES ($1, $2, 'visitor-map-entry', $3, '{}'::jsonb)`,
      [actor, `visitor-map.${action}`, id],
    );
  }
}
