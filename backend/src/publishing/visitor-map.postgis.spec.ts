import 'reflect-metadata';
import { randomUUID } from 'node:crypto';
import { join } from 'node:path';
import { DataSource } from 'typeorm';
import { afterAll, beforeAll, expect, it } from 'vitest';
import { validateEnvironment } from '../config/environment';
import { createDataSourceOptions } from '../database/database.config';
import { UserRole } from '../identity/access-control';
import type { AuthContext } from '../identity/auth-context';
import { VisitorMapService } from './visitor-map.service';

// Build the backend first and opt in with a disposable loopback database named visitor_map_test.
const testDatabase = process.env.VISITOR_MAP_TEST_DATABASE_URL;
let database: DataSource;

beforeAll(async () => {
  if (!testDatabase) return;
  const url = new URL(testDatabase);
  if (
    !['127.0.0.1', 'localhost'].includes(url.hostname) ||
    url.pathname !== '/visitor_map_test' ||
    url.search
  ) {
    throw new Error('Use a disposable local database named visitor_map_test.');
  }
  database = new DataSource({
    ...createDataSourceOptions(
      validateEnvironment({ DATABASE_URL: testDatabase, NODE_ENV: 'test' }),
    ),
    entities: [],
    migrations: [join(process.cwd(), 'dist', 'database', 'migrations', '[0-9]*-*.js')],
  });
  await database.initialize();
  await database.runMigrations();
  const [schema] = await database.query<Array<{ table_name: string | null }>>(
    "SELECT to_regclass('visitor_map_entries') AS table_name",
  );
  if (!schema?.table_name) {
    throw new Error('Build the backend before running the PostGIS map checks.');
  }
}, 60_000);

afterAll(async () => {
  if (database?.isInitialized) await database.destroy();
});

const coordinates = { latitude: 36, longitude: 44 };

function auth(id: string, role: UserRole): AuthContext {
  return { user: { id, role } } as AuthContext;
}

it.skipIf(!testDatabase)(
  'projects only eligible locations and approved map media and revokes access after source changes',
  async () => {
    const teacher = randomUUID();
    const other = randomUUID();
    const admin = randomUUID();
    const category = randomUUID();
    const type = randomUUID();
    const template = randomUUID();
    const version = randomUUID();
    const record = randomUUID();
    const publicId = randomUUID();
    const location = randomUUID();
    const restricted = randomUUID();
    const nonPoint = randomUUID();
    const video = randomUUID();
    const upload = randomUUID();
    const unmanaged = randomUUID();
    const tag = 'map-fixture-' + record;
    const owner = auth(teacher, UserRole.TEACHER);
    const otherTeacher = auth(other, UserRole.TEACHER);
    const adminAuth = auth(admin, UserRole.ADMIN);
    const map = new VisitorMapService(database);

    // Seed only synthetic content. Bypass unrelated publication triggers for fixtures
    // within this transaction; service calls and subsequent changes run normally.
    await database.transaction(async (manager) => {
      await manager.query('SET LOCAL session_replication_role = replica');
      await manager.query(
        "INSERT INTO users (id, role) VALUES ($1,'teacher'),($2,'teacher'),($3,'admin')",
        [teacher, other, admin],
      );
      await manager.query(
        "INSERT INTO categories (id, stable_key, slug, records_allowed, publication_status) VALUES ($1,$2,$2,true,'published')",
        [category, tag],
      );
      await manager.query(
        "INSERT INTO category_translations (category_id, locale, name) VALUES ($1,'en',$2)",
        [category, tag],
      );
      await manager.query('INSERT INTO record_types (id, stable_key) VALUES ($1,$2)', [type, tag]);
      await manager.query(
        "INSERT INTO record_type_translations (record_type_id,locale,name) VALUES ($1,'en',$2)",
        [type, tag],
      );
      await manager.query(
        'INSERT INTO record_templates (id, record_type_id, stable_key, name) VALUES ($1,$2,$3,$3)',
        [template, type, tag],
      );
      await manager.query(
        "INSERT INTO template_versions (id, template_id, version, status) VALUES ($1,$2,1,'active')",
        [version, template],
      );
      await manager.query(
        "INSERT INTO scientific_records (id, stable_id, status, slug, category_id, record_type_id, template_version_id, owner_user_id, published_at) VALUES ($1,$2,'published',$3,$4,$5,$6,$7,now())",
        [record, publicId, tag, category, type, version, teacher],
      );
      await manager.query(
        "INSERT INTO record_translations (record_id,locale,title,status) VALUES ($1,'en',$2,'published')",
        [record, tag],
      );
      await manager.query(
        `
      INSERT INTO record_locations (id, record_id, label, exact_geometry, public_geometry, visibility, sensitivity_reason, public_precision_metres, owner_user_id)
      VALUES ($1,$4,'Generalized Ridge',ST_SetSRID(ST_MakePoint(45,37),4326),ST_SetSRID(ST_MakePoint(44,36),4326),'approximate','sensitive site',1000,$5),
             ($2,$4,'Restricted Ridge',ST_SetSRID(ST_MakePoint(45,37),4326),NULL,'restricted','sensitive site',NULL,$5),
             ($3,$4,'Mapped Region',ST_GeomFromText('LINESTRING(44 36, 45 37)',4326),ST_GeomFromText('LINESTRING(44 36, 45 37)',4326),'public',NULL,NULL,$5)
    `,
        [location, restricted, nonPoint, record, teacher],
      );
      await manager.query(
        `
      INSERT INTO media_assets (id, storage_key, derivative_storage_key, original_filename, declared_content_type, byte_size, media_kind, processing_status, rights_statement, owner_user_id, map_upload)
      VALUES ($1,'quarantine/' || $1::uuid::text,'processed/test-' || $1::uuid::text,'field.mp4','video/mp4',500,'video','approved','fixture',$4,false),
             ($2,'quarantine/' || $2::uuid::text,NULL,'field.pdf','application/pdf',500,'document','quarantined','fixture',$4,true),
             ($3,'quarantine/' || $3::uuid::text,NULL,'ordinary.jpg','image/jpeg',500,'image','quarantined','fixture',$4,false)
    `,
        [video, upload, unmanaged, teacher],
      );
      await manager.query(
        "INSERT INTO record_media (record_id,media_asset_id,purpose,caption) VALUES ($1,$2,'field','Ridge video')",
        [record, video],
      );
    });

    const options = await map.recordOptions(owner, record);
    expect(options.locations).toEqual([
      { id: location, label: 'Generalized Ridge', ...coordinates, approximate: true },
    ]);
    await expect(map.recordOptions(otherTeacher, record)).rejects.toThrow('Record not found');
    await expect(map.recordOptions(adminAuth, record)).resolves.toMatchObject({
      record: { id: record },
    });
    const source = { recordId: record, locationId: location, placeName: tag, published: true };
    await expect(map.save(owner, { ...source, locationId: restricted })).rejects.toThrow(
      'saved public location',
    );
    await expect(map.save(owner, { ...source, latitude: 37, longitude: 45 })).rejects.toThrow(
      'saved public location',
    );
    await expect(map.save(otherTeacher, source)).rejects.toThrow('saved public location');
    const recordEntry = await map.save(owner, source);
    const videoEntry = await map.save(owner, {
      ...source,
      placeName: tag + ' video',
      mediaId: video,
    });
    const published = await map.listPublic({ q: tag });
    expect(published.items).toHaveLength(2);
    expect(published.items.find(({ id }) => id === videoEntry.id)).toMatchObject({
      ...coordinates,
      approximate: true,
      record: { publicId },
      media: { kind: 'video' },
    });
    expect(JSON.stringify(published)).not.toContain(video);
    expect(JSON.stringify(published)).not.toContain('processed/');
    const scoped = await map.listPublic({ q: tag, bounds: '43,35,45,37', sort: 'name', limit: 1 });
    expect(scoped).toMatchObject({ items: [{ id: recordEntry.id }], total: 2, hasMore: true });
    await expect(
      map.listPublic({ q: tag, content: 'video', bounds: '43,35,45,37' }),
    ).resolves.toMatchObject({ items: [{ id: videoEntry.id }], total: 1 });
    await expect(
      map.listPublic({ entry: recordEntry.id, bounds: '50,35,51,37' }),
    ).resolves.toMatchObject({ items: [], total: 0 });
    await expect(map.listPublic({ entry: recordEntry.id })).resolves.toMatchObject({
      items: [{ id: recordEntry.id, approximate: true }],
    });
    await expect(map.publicMedia(videoEntry.id, 'video')).resolves.toBe(video);
    await expect(map.hide(otherTeacher, videoEntry.id)).rejects.toThrow('Map entry not found');
    await expect(map.save(otherTeacher, source, recordEntry.id)).rejects.toThrow(
      'Map entry not found',
    );
    expect((await map.listManaged(otherTeacher, { q: tag })).items).toHaveLength(0);
    expect((await map.listManaged(adminAuth, { q: tag })).items).toHaveLength(2);
    await expect(
      map.listManaged(owner, { q: tag, status: 'published', limit: 1 }),
    ).resolves.toMatchObject({ items: [{ visible: true }], hasMore: true });
    await expect(
      map.listManaged(owner, { q: tag, status: 'published', limit: 1, offset: 1 }),
    ).resolves.toMatchObject({ items: [{ visible: true }], hasMore: false });

    await database.query('DELETE FROM record_media WHERE record_id = $1 AND media_asset_id = $2', [
      record,
      video,
    ]);
    await expect(map.publicMedia(videoEntry.id, 'video')).rejects.toThrow(
      'Published map media not found',
    );
    await database.query(
      "UPDATE record_locations SET visibility = 'restricted', public_geometry = NULL WHERE id = $1",
      [location],
    );
    expect((await map.listPublic({ q: tag })).items).toEqual([]);
    expect((await map.listPublic({ entry: recordEntry.id })).items).toEqual([]);
    await expect(map.hide(adminAuth, recordEntry.id)).resolves.toEqual(recordEntry);

    const uploadSource = {
      placeName: tag,
      description: 'Bedding exposed beside the track',
      ...coordinates,
    };
    await expect(
      map.save(owner, { ...uploadSource, mediaId: unmanaged, published: false }),
    ).rejects.toThrow('field upload');
    await expect(
      map.save(owner, { ...uploadSource, mediaId: upload, published: true }),
    ).rejects.toThrow('finish processing');
    const draft = await map.save(owner, { ...uploadSource, mediaId: upload, published: false });
    await expect(map.publicMedia(draft.id, 'document')).rejects.toThrow(
      'Published map media not found',
    );
    expect((await map.listManaged(owner, { q: tag })).items).toHaveLength(3);
    const drafts = await map.listManaged(owner, { q: tag, status: 'draft' });
    expect(drafts.items).toContainEqual(
      expect.objectContaining({ id: draft.id, published: false }),
    );
    expect(drafts.hasMore).toBe(false);
    await expect(map.listManaged(owner, { q: tag, status: 'unavailable' })).resolves.toMatchObject({
      items: [{ id: videoEntry.id, visible: false }],
      hasMore: false,
    });
    await database.query(
      `
    INSERT INTO media_derivatives (id, media_asset_id, derivative_kind, page_number, storage_key, content_type, byte_size, width, height, sha256)
    VALUES ($1,$2,'page',1,'processed/test-' || $2::uuid::text,'image/webp',20,200,300,repeat('a',64))
  `,
      [randomUUID(), upload],
    );
    await database.query("UPDATE media_assets SET processing_status = 'approved' WHERE id = $1", [
      upload,
    ]);
    await map.save(owner, { ...uploadSource, mediaId: upload, published: true }, draft.id);
    expect((await map.listPublic({ q: tag })).items).toMatchObject([
      { id: draft.id, media: { kind: 'document', pageCount: 1 } },
    ]);
    await expect(map.publicMedia(draft.id, 'document')).resolves.toBe(upload);
    await map.hide(owner, draft.id);
    await expect(map.publicMedia(draft.id, 'document')).rejects.toThrow(
      'Published map media not found',
    );
  },
);
