require('reflect-metadata');
const { randomUUID } = require('node:crypto');
const { appDataSource: db } = require('./dist/database/data-source');
const { VisitorMapService } = require('./dist/publishing/visitor-map.service');

const places = [
  ['rawandiz-canyon', 36.617, 44.502, 'https://commons.wikimedia.org/wiki/File:Rawandiz_Canyon_(Kharand)_01.jpg'],
  ['bekhal-spring', 36.618, 44.498, 'https://commons.wikimedia.org/wiki/File:Bekhal_Spring_01.jpg'],
  ['gali-ali-beg-waterfall', 36.631, 44.446, 'https://commons.wikimedia.org/wiki/Category:Gali_Ali_Beg_Waterfall'],
  ['dukan-dam-rock-exposure', 35.954, 44.953, 'https://commons.wikimedia.org/wiki/Category:Dukan_Dam'],
];

async function seed() {
  if (new URL(process.env.DATABASE_URL).hostname !== 'database') {
    throw new Error('This seed is for the local Compose database only.');
  }
  await db.initialize();
  try {
    return await db.transaction(async (manager) => {
      const [actor] = await manager.query("SELECT id, role FROM users WHERE role = 'admin' AND status = 'active' ORDER BY created_at, id LIMIT 1");
      if (!actor) throw new Error('An active local administrator is required.');
      const scoped = { transaction: (callback) => callback(manager) };
      const map = new VisitorMapService(scoped);
      const results = [];

      for (const [slug, latitude, longitude, source] of places) {
        const [record] = await manager.query(
          "SELECT r.id, t.title FROM scientific_records r JOIN record_translations t ON t.record_id = r.id AND t.locale = 'en' AND t.status = 'published' WHERE r.slug = $1 AND r.status = 'published' FOR UPDATE OF r",
          [slug],
        );
        if (!record) throw new Error('Published seed record missing: ' + slug);
        const [existing] = await manager.query('SELECT 1 FROM visitor_map_entries WHERE record_id = $1 LIMIT 1', [record.id]);
        if (existing) { results.push('Already on the dashboard: ' + slug); continue; }
        const [hasLocation] = await manager.query('SELECT 1 FROM record_locations WHERE record_id = $1 LIMIT 1', [record.id]);
        if (hasLocation) { results.push('Preserved existing location: ' + slug); continue; }

        const id = randomUUID();
        await manager.query(
          "INSERT INTO record_locations (id, record_id, label, exact_geometry, public_geometry, visibility, sensitivity_reason, public_precision_metres, owner_user_id) SELECT $1, $2, $3, point, point, 'approximate', 'Sourced landmark representative point, not a surveyed field location.', 500, $6 FROM (SELECT ST_SetSRID(ST_MakePoint($4, $5), 4326) AS point) s",
          [id, record.id, record.title, longitude, latitude, actor.id],
        );
        await manager.query(
          "INSERT INTO content_audit_events (actor_user_id, action, target_type, target_id, metadata) VALUES ($1, 'scientific-record.location-seeded', 'scientific-record', $2, $3::jsonb)",
          [actor.id, record.id, JSON.stringify({ locationId: id, source, visibility: 'approximate' })],
        );
        await map.save({ user: actor }, { recordId: record.id, locationId: id, placeName: record.title, published: true });
        results.push('Seeded: ' + slug);
      }
      return results;
    });
  } finally {
    await db.destroy();
  }
}

seed().then((results) => console.log(results.join('\n'))).catch((error) => {
  console.error('Map seed failed; transaction rolled back.', error.code ?? error.name);
  process.exitCode = 1;
});
