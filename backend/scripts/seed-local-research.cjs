'use strict';

require('reflect-metadata');

const { randomUUID } = require('node:crypto');
const { setTimeout: delay } = require('node:timers/promises');
const { ConfigService } = require('@nestjs/config');
const { validateEnvironment } = require('../dist/config/environment');
const { appDataSource: database } = require('../dist/database/data-source');
const { MediaService } = require('../dist/media/media.service');
const { MediaProcessorService } = require('../dist/media/media-processor.service');
const { ResearchService } = require('../dist/research/research.service');
const { ResearchSubmissionsService } = require('../dist/research/research-submissions.service');

const filenamePrefix = 'gk-research-preview-v1-';
const topics = [
  ['Carbonate Beds', 'Journal article', 'describing bed contacts, grain textures, and fossil fragments'],
  ['Ridge Faults', 'Field report', 'recording fracture orientations and the relationships between folds and faults'],
  ['Alluvial Fans', 'Conference paper', 'comparing sediment sorting, channel shapes, and changes across a fan surface'],
  ['Sandstone Textures', 'Research note', 'distinguishing grain shape, cement, and evidence of transport'],
  ['Spring Catchments', 'Technical report', 'connecting observations of springs with terrain, drainage, and mapped rock units'],
  ['Fossil Assemblages', 'Thesis', 'organizing fossil observations alongside preservation and stratigraphic context'],
  ['Slope Deposits', 'Field report', 'describing loose sediment and comparing its shape with the slopes above it'],
  ['Folded Stratigraphy', 'Journal article', 'comparing measured beds with sketches of fold geometry'],
  ['River Terraces', 'Research note', 'distinguishing paired terrace surfaces from locally deposited gravel bars'],
  ['Thin-Section Microscopy', 'Technical report', 'documenting mineral textures and separating observations from interpretation'],
];
const approaches = [
  ['Field Observations', 'Demo Field Studies Team', 'A sample field log illustrates'],
  ['A Comparative Study', 'Demo Geoscience Collective', 'A worked comparison illustrates'],
  ['Methods and Interpretation', 'Demo Methods Group', 'A reproducible observation worksheet illustrates'],
  ['Notes from a Transect', 'Demo Earth Science Lab', 'A model transect description illustrates'],
  ['An Illustrated Guide to Interpretation', 'Demo Regional Geology Team', 'An annotated workflow illustrates'],
];

const fixtures = approaches.flatMap(([approach, author, opening], group) =>
  topics.map(([topic, researchType, methods], index) => {
    const number = String(group * topics.length + index + 1).padStart(2, '0');
    return {
      number,
      filename: `${filenamePrefix}${number}.pdf`,
      title: `Sample Research ${number}: ${topic} — ${approach}`,
      author,
      researchType,
      summary: `${opening} ${methods}. This fictional publication is provided for testing the local research catalogue.`,
    };
  }),
);

function pdf(fixture) {
  const lines = [
    'GEO-KURDISTAN | LOCAL RESEARCH PREVIEW', '',
    ...wrap(fixture.title.replaceAll('—', '-')), '',
    fixture.author, fixture.researchType, '',
    'Summary', ...wrap(fixture.summary), '',
    'Demonstration PDF. This is not a published scientific study.',
  ];
  const escaped = (value) => value.replace(/[\\()]/g, '\\$&');
  const stream = `BT /F1 13 Tf 49 741 Td 21 TL\n${lines.map((line) => `(${escaped(line)}) Tj T*`).join('\n')}\nET\n`;
  const objects = [
    '<< /Type /Catalog /Pages 2 0 R >>',
    '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
    '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 5 0 R >> >> /Contents 4 0 R >>',
    `<< /Length ${Buffer.byteLength(stream)} >>\nstream\n${stream}endstream`,
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>',
  ];
  let output = '%PDF-1.4\n';
  const offsets = objects.map((object, index) => {
    const offset = Buffer.byteLength(output);
    output += `${index + 1} 0 obj\n${object}\nendobj\n`;
    return offset;
  });
  const xref = Buffer.byteLength(output);
  output += `xref\n0 ${offsets.length + 1}\n0000000000 65535 f \n`;
  output += offsets.map((offset) => `${String(offset).padStart(10, '0')} 00000 n \n`).join('');
  return Buffer.from(`${output}trailer\n<< /Root 1 0 R /Size ${offsets.length + 1} >>\nstartxref\n${xref}\n%%EOF\n`);
}

function wrap(value) {
  return value.match(/.{1,70}(?:\s+|$)|\S{1,70}/g).map((line) => line.trim());
}

async function findFixture(fixture) {
  const rows = await database.query(
    `SELECT m.id AS "assetId", m.processing_status AS status, s.id, s.decision
     FROM media_assets m LEFT JOIN research_submissions s ON s.media_asset_id=m.id
     WHERE m.original_filename=$1 AND m.research_upload`,
    [fixture.filename],
  );
  if (rows.length > 1 || (rows.length === 1 && !rows[0].id)) throw new Error('Fixture filename collision.');
  return rows[0];
}

async function createFixture(auth, media, fixture) {
  const bytes = pdf(fixture);
  return database.transaction(async (manager) => {
    const upload = await media.initiateResearchUpload(auth.user.id, {
      filename: fixture.filename,
      byteSize: bytes.length,
    }, manager);
    const id = randomUUID();
    await manager.query(
      `INSERT INTO research_submissions (id, submitter_id, media_asset_id, title, research_type, author)
       VALUES ($1,$2,$3,$4,$5,$6)`,
      [id, auth.user.id, upload.mediaAssetId, fixture.title, fixture.researchType, fixture.author],
    );
    const response = await fetch(upload.uploadUrl, {
      method: 'PUT', headers: upload.requiredHeaders, body: bytes, signal: AbortSignal.timeout(30_000),
    });
    if (!response.ok) throw new Error(`Fixture upload returned HTTP ${response.status}.`);
    return { id, assetId: upload.mediaAssetId, status: 'pending' };
  });
}

async function storeLegacySummary(manager, publicId, auth, summary) {
  const [changed] = await manager.query(
    `WITH updated AS (
       UPDATE research_translations t SET abstract=$2, updated_at=now()
       FROM research_publications p WHERE p.stable_id=$1 AND p.id=t.research_publication_id
         AND t.locale='und' AND t.status='published' AND t.abstract IS DISTINCT FROM $2
       RETURNING p.id
     ) SELECT id FROM updated`,
    [publicId, summary],
  );
  if (!changed) return;
  await manager.query(
    `INSERT INTO research_revisions (research_publication_id, revision, snapshot, reason, actor_user_id)
     SELECT p.id, last.revision+1, jsonb_set(last.snapshot, '{translations}',
       (SELECT jsonb_agg(t) FROM research_translations t WHERE t.research_publication_id=p.id)),
       'research.local-seed-summary', $2
     FROM research_publications p JOIN LATERAL (
       SELECT revision, snapshot FROM research_revisions WHERE research_publication_id=p.id
       ORDER BY revision DESC LIMIT 1
     ) last ON true WHERE p.id=$1`,
    [changed.id, auth.user.id],
  );
}

async function seedFixture(auth, media, processor, fixture) {
  let attempt = await findFixture(fixture);
  if (attempt?.decision === 'approved') return 'kept';
  if (attempt?.decision === 'rejected') throw new Error('Fixture was rejected by a reviewer.');
  attempt ??= await createFixture(auth, media, fixture);

  if (attempt.status === 'pending') await media.confirm(auth.user.id, attempt.assetId, true);
  await processor.process(attempt.assetId);
  attempt = await findFixture(fixture);
  for (let check = 0; attempt.status === 'processing' && check < 45; check++) {
    await delay(1_000);
    attempt = await findFixture(fixture);
  }
  if (attempt.status !== 'approved') throw new Error(`Fixture media state: ${attempt.status}.`);

  await database.transaction(async (manager) => {
    const transactionalDataSource = { transaction: (work) => work(manager) };
    const research = new ResearchService(transactionalDataSource);
    const submissions = new ResearchSubmissionsService(transactionalDataSource, media, research);
    const publication = await submissions.approve(auth, attempt.id, fixture);
    await storeLegacySummary(manager, publication.publicId, auth, fixture.summary);
  });
  return 'added';
}

async function main() {
  const [mode, ...rest] = process.argv.slice(2);
  if (rest.length || !['--dry-run', '--apply-backblaze'].includes(mode)) {
    throw new Error('Choose --dry-run or --apply-backblaze in the local Compose API container.');
  }
  if (!process.env.DATABASE_URL || new URL(process.env.DATABASE_URL).hostname !== 'database') {
    throw new Error('The seed requires the local Compose database service.');
  }
  const storage = new URL(process.env.MEDIA_STORAGE_ENDPOINT);
  if (storage.protocol !== 'https:' || !storage.hostname.endsWith('.backblazeb2.com')) {
    throw new Error('The seed requires the authorized Backblaze storage configuration.');
  }
  await database.initialize();
  const runner = database.createQueryRunner();
  await runner.connect();
  try {
    const [{ locked }] = await runner.query("SELECT pg_try_advisory_lock(hashtext('gk-research-preview-v1')) AS locked");
    if (!locked) throw new Error('The local research seed is already running.');
    const [user] = await runner.query("SELECT id, role FROM users WHERE role='admin' AND status='active' ORDER BY created_at,id LIMIT 1");
    if (!user) throw new Error('An active local administrator is required.');
    const auth = { user };
    const found = await Promise.all(fixtures.map(findFixture));
    const completed = found.filter((entry) => entry?.decision === 'approved').length;
    console.log(JSON.stringify({ fixtures: fixtures.length, completed, remaining: fixtures.length - completed, mode }));
    if (mode === '--dry-run') return;

    const config = new ConfigService(validateEnvironment(process.env));
    // The seed's coordinator invokes the ordinary processor after confirmation.
    // The running worker may be on an older build and receives no fixture jobs.
    const media = new MediaService(database, config, { enqueueMedia: async () => randomUUID() });
    const processor = new MediaProcessorService(database, config);
    const totals = { added: 0, kept: 0, failed: 0 };
    for (let index = 0; index < fixtures.length; index += 4) {
      const batch = fixtures.slice(index, index + 4);
      const results = await Promise.allSettled(batch.map((fixture) => seedFixture(auth, media, processor, fixture)));
      results.forEach((result, position) => {
        if (result.status === 'fulfilled') totals[result.value]++;
        else {
          totals.failed++;
          console.error(`Fixture ${batch[position].number} did not complete (${result.reason?.constructor?.name ?? 'Error'}).`);
        }
      });
      console.log(JSON.stringify(totals));
      if (totals.failed) break;
    }
    if (totals.failed) process.exitCode = 1;
  } finally {
    await runner.query("SELECT pg_advisory_unlock(hashtext('gk-research-preview-v1'))").catch(() => undefined);
    await runner.release();
    await database.destroy();
  }
}

main().catch(() => {
  console.error('Local research seed stopped before it could finish. Check the container, database, and storage configuration.');
  process.exitCode = 1;
});
