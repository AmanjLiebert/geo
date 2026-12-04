'use strict';

require('reflect-metadata');

const { ConfigService } = require('@nestjs/config');
const { appDataSource } = require('../dist/database/data-source');
const { EditorialService } = require('../dist/editorial/editorial.service');
const { MediaService } = require('../dist/media/media.service');
const { ScientificTrustService } = require('../dist/publishing/scientific-trust.service');
const { VisitorMapService } = require('../dist/publishing/visitor-map.service');
const { ResearchService } = require('../dist/research/research.service');
const { RecordsService } = require('../dist/scientific-content/records.service');
const { ScientificStructureService } = require('../dist/scientific-content/scientific-structure.service');
const { images, profiles, records, sources } = require('./local-preview-content-data.cjs');

async function mapPreview(manager, slug) {
  if (slug === 'sheikh-turab-pila-spi-section') {
    // A rounded representative point from section 2 of the cited paper.
    return {
      latitude: 36.53,
      longitude: 44.14,
      placeName: 'Sheikh Turab measured section',
      description: 'The published section describes 92.5 metres of Eocene carbonate beds. The image shows layered rock at Rawandiz Canyon for context.',
      photoEntry: false,
      reason: 'Rounded study-area coordinates from the cited paper.',
      precision: 1000,
    };
  }
  if (slug !== 'rawandiz-road-corridor-exposure') return;
  const [point] = await manager.query(
    "SELECT ST_Y(l.geometry) AS latitude, ST_X(l.geometry) AS longitude FROM public_record_locations l JOIN scientific_records r ON r.id = l.record_id WHERE r.slug = 'rawandiz-canyon' AND r.status = 'published' AND l.visibility = 'approximate' AND ST_GeometryType(l.geometry) = 'ST_Point' ORDER BY l.id LIMIT 1",
  );
  if (point) return {
    ...point,
    placeName: 'Rawandiz Canyon',
    description: 'Roadside view of exposed rock along the canyon corridor.',
    photoEntry: true,
    reason: 'Existing representative canyon point for this landscape-scale view.',
    precision: 500,
  };
}

async function seed(manager, counts) {
  await manager.query("SELECT pg_advisory_xact_lock(hashtext('geo-kurdistan-local-preview-content'))");
  const [actor] = await manager.query(
    "SELECT id, role FROM users WHERE role = 'admin' AND status = 'active' ORDER BY created_at, id LIMIT 1",
  );
  if (!actor) throw new Error('An active local administrator is required.');

  // All service methods use the same transaction, including reads after writes.
  const database = {
    query: manager.query.bind(manager),
    transaction: (work) => work(manager),
  };
  const trust = new ScientificTrustService(database);
  const catalogue = new RecordsService(database, trust);
  const structure = new ScientificStructureService(database);
  const media = new MediaService(database, new ConfigService(process.env), {});
  const map = new VisitorMapService(database);

  for (const [slug, description] of Object.entries(profiles)) {
    const [category] = await manager.query(
      "SELECT c.id, c.position, c.image_media_asset_id, p.image_media_asset_id AS parent_image, t.name, t.summary, t.description, EXISTS(SELECT 1 FROM category_draft_revisions d WHERE d.category_id = c.id) AS has_draft FROM categories c JOIN categories p ON p.id = c.parent_id JOIN category_translations t ON t.category_id = c.id AND t.locale = 'en' WHERE c.slug = $1 AND c.status = 'active' AND c.publication_status = 'published' AND p.status = 'active' AND p.publication_status = 'published' FOR UPDATE OF c",
      [slug],
    );
    if (!category || category.has_draft || category.image_media_asset_id || category.summary?.trim() || category.description?.trim()) continue;
    await structure.editCategory(actor.id, category.id, {
      title: category.name,
      summary: description.split('. ')[0] + '.',
      description,
      imageMediaAssetId: category.parent_image ?? undefined,
      position: category.position,
    });
    await structure.publishCategory(actor.id, category.id);
    counts.profiles++;
  }

  for (const [category, type, slug, title, summary, description, attributes, sourceKey, imageKey] of records) {
    const [binding] = await manager.query(
      "SELECT c.id AS category_id, rt.id AS type_id FROM categories c JOIN category_record_types b ON b.category_id = c.id AND b.status = 'active' JOIN record_types rt ON rt.id = b.record_type_id AND rt.status = 'active' WHERE c.slug = $1 AND c.status = 'active' AND c.publication_status = 'published' AND rt.stable_key = $2 FOR SHARE OF c, b, rt",
      [category, type],
    );
    if (!binding) continue;
    const [covered] = await manager.query(
      "SELECT 1 FROM scientific_records r WHERE r.slug = $1 OR (r.category_id = $2 AND r.record_type_id = $3 AND r.status = 'published')",
      [slug, binding.category_id, binding.type_id],
    );
    if (covered) continue;
    try {
      const [filename, altText] = images[imageKey];
      const [photo] = await manager.query(
        "SELECT id FROM media_assets WHERE original_filename = $1 AND owner_user_id = $2 AND NOT map_upload AND media_kind = 'image' AND processing_status = 'approved' AND btrim(rights_statement) <> '' ORDER BY created_at, id LIMIT 1",
        [filename, actor.id],
      );
      if (!photo) throw new Error('Approved preview image unavailable.');

      const record = await catalogue.create(actor.id, {
        categoryId: binding.category_id,
        recordTypeId: binding.type_id,
        slug,
        attributes,
      });
      await catalogue.upsertTranslation(actor.id, record.id, 'en', { title, summary, description, sourceLocale: 'en' });

      const [sourceTitle, sourceUrl, publicationYear] = sources[sourceKey];
      const [existing] = await manager.query(
        'SELECT id FROM scientific_references WHERE source_url = $1 ORDER BY created_at, id LIMIT 1',
        [sourceUrl],
      );
      const reference = existing ?? await trust.createReference(actor.id, {
        sourceType: sourceKey === 'rawandiz' ? 'website' : 'journal',
        authors: [],
        title: sourceTitle,
        sourceUrl,
        publicationYear,
      });
      if (!existing) counts.references++;
      await trust.addEvidence(actor.id, record.id, {
        referenceId: reference.id,
        evidenceKind: 'supporting',
        notes: 'Source for the record’s geological description and structured fields.',
      });

      const caption = sourceKey === 'rawandiz'
        ? altText
        : 'Context photograph. ' + altText;
      await media.attachToRecord(actor.id, record.id, {
        mediaAssetId: photo.id, purpose: 'primary', caption, description: caption, altText, isPrimary: true,
      });

      const point = await mapPreview(manager, slug);
      const location = point && await trust.addLocation(actor.id, record.id, {
        label: point.placeName,
        exactLatitude: point.latitude,
        exactLongitude: point.longitude,
        publicLatitude: point.latitude,
        publicLongitude: point.longitude,
        visibility: 'approximate',
        sensitivityReason: point.reason,
        publicPrecisionMetres: point.precision,
      });
      await catalogue.submitForReview(actor.id, record.id);
      await catalogue.publish(actor.id, record.id);
      counts.records++;
      if (location) {
        await map.save({ user: actor }, {
          recordId: record.id,
          locationId: location.id,
          mediaId: point.photoEntry ? photo.id : undefined,
          placeName: point.placeName,
          description: point.description,
          published: true,
        });
        counts.mapEntries++;
      }
    } catch (error) {
      const response = error.getResponse?.();
      const detail = response?.issues?.map(({ field, code }) => field + '/' + code).join(', ');
      throw new Error(slug + ': ' + (detail || response?.message || error.code || error.message));
    }
  }

  const [researchExists] = await manager.query(
    "SELECT 1 FROM research_publications WHERE slug = 'sheikh-turab-pila-spi-research' OR doi = '10.18268/BSGM2024v76n3a220524'",
  );
  if (!researchExists) {
    const research = new ResearchService(database);
    const study = await research.create(actor.id, {
      slug: 'sheikh-turab-pila-spi-research',
      doi: '10.18268/BSGM2024v76n3a220524',
      publicationYear: 2024,
      rightsStatement: 'Citation and original summary. Consult the journal for full-text rights.',
    });
    await research.upsertTranslation(actor.id, study.id, 'en', {
      title: sources.pila[0],
      abstract: 'The authors logged a 92.5-metre carbonate section and used thin sections to interpret the sedimentary setting of the Middle to Late Eocene Pila Spi Formation at Sheikh Turab.',
    });
    for (const displayName of ['I. S. Asaad', 'A. M. Ahmed', 'S. M. Balaky']) {
      await research.addContributor(actor.id, study.id, { displayName, contributionRole: 'Author' });
    }
    counts.researchDrafts++;
  }

  const [newsExists] = await manager.query(
    "SELECT 1 FROM news_articles WHERE slug = 'reading-the-pila-spi-formation'",
  );
  if (!newsExists) {
    const editorial = new EditorialService(database);
    const story = await editorial.createNews(actor.id, {
      slug: 'reading-the-pila-spi-formation',
      tags: ['Stratigraphy', 'Kurdistan geology'],
      sourceLinks: [sources.pila[1]],
    });
    await editorial.newsTranslation(actor.id, story.id, 'en', {
      headline: 'Reading the Pila Spi Formation at Sheikh Turab',
      summary: 'A measured rock section shows how geologists reconstruct an ancient carbonate environment.',
      body: 'At Sheikh Turab, geologists logged 92.5 metres of the Pila Spi Formation and examined carbonate samples under the microscope. The combination of field observations and thin sections allowed the authors to interpret the rocks as deposits of a semi-restricted lagoon. In the catalogue, compare the formation profile, measured section and specimen suite to see how each kind of record contributes to the interpretation.',
    });
    counts.newsDrafts++;
  }
}

async function main() {
  const args = process.argv.slice(2);
  if (args.length !== 1 || !['--dry-run', '--apply'].includes(args[0])) {
    throw new Error('Choose --dry-run or --apply inside the local Compose API container.');
  }
  if (!process.env.DATABASE_URL || new URL(process.env.DATABASE_URL).hostname !== 'database') {
    throw new Error('The preview seed requires the local Compose database service.');
  }
  const dryRun = args[0] === '--dry-run';
  const counts = { profiles: 0, records: 0, references: 0, mapEntries: 0, researchDrafts: 0, newsDrafts: 0 };
  const rollback = new Error('Preview transaction rolled back.');
  await appDataSource.initialize();
  try {
    await appDataSource.transaction(async (manager) => {
      await seed(manager, counts);
      if (dryRun) throw rollback;
    });
  } catch (error) {
    if (error !== rollback) throw error;
  } finally {
    await appDataSource.destroy();
  }
  console.log(JSON.stringify({ mode: dryRun ? 'dry-run' : 'applied', ...counts }));
}

main().catch((error) => {
  console.error('Preview seed rolled back.', error.getResponse?.()?.message ?? error.code ?? error.message);
  process.exitCode = 1;
});
