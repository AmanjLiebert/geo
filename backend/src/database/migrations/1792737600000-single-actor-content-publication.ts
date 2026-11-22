import { MigrationInterface, QueryRunner } from 'typeorm';

export class SingleActorContentPublication1792737600000 implements MigrationInterface {
  name = 'SingleActorContentPublication1792737600000';

  async up(queryRunner: QueryRunner): Promise<void> {
    await this.replaceReviewPolicy(queryRunner, false);
    await queryRunner.query(`
      ALTER TABLE scientific_references
        DROP CONSTRAINT ck_scientific_references_independent_verification,
        ADD CONSTRAINT ck_scientific_references_verifier CHECK (
          verification_status <> 'verified' OR verified_by_user_id IS NOT NULL
        )
    `);
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await this.replaceReviewPolicy(queryRunner, true);
    await queryRunner.query(`
      ALTER TABLE scientific_references
        DROP CONSTRAINT ck_scientific_references_verifier,
        ADD CONSTRAINT ck_scientific_references_independent_verification CHECK (
          verification_status <> 'verified' OR (
            verified_by_user_id IS NOT NULL AND verified_by_user_id <> created_by_user_id
          )
        ) NOT VALID
    `);
  }

  private async replaceReviewPolicy(queryRunner: QueryRunner, independent: boolean) {
    const translatorCheck = independent
      ? 'OR NEW.reviewer_user_id IS NOT DISTINCT FROM NEW.translator_user_id'
      : '';
    await queryRunner.query(`
      CREATE OR REPLACE FUNCTION enforce_independent_translation_review() RETURNS trigger AS $$
      BEGIN
        IF NEW.status IN ('reviewed', 'published') AND (NEW.reviewer_user_id IS NULL ${translatorCheck}) THEN
          RAISE EXCEPTION '${independent ? 'Reviewed translations require an independent reviewer' : 'Reviewed translations require an identified reviewer'}';
        END IF;
        RETURN NEW;
      END;
      $$ LANGUAGE plpgsql
    `);
    const pageTranslationGuard = independent
      ? 'enforce_managed_page_translation_review'
      : 'enforce_independent_translation_review';
    await queryRunner.query(`
      DROP TRIGGER "trg_managed_page_translations_independent_review" ON managed_page_translations;
      CREATE TRIGGER "trg_managed_page_translations_independent_review"
      BEFORE INSERT OR UPDATE OF status, translator_user_id, reviewer_user_id, locale, managed_page_id
      ON managed_page_translations FOR EACH ROW EXECUTE FUNCTION ${pageTranslationGuard}()
    `);
    for (const kind of ['research', 'news', 'managed_page'] as const) {
      await queryRunner.query(publicationTrigger(kind, independent));
    }
  }
}

function publicationTrigger(kind: 'research' | 'news' | 'managed_page', independent: boolean) {
  const translationKey = {
    research: 'research_publication_id',
    news: 'news_article_id',
    managed_page: 'managed_page_id',
  }[kind];
  const authorKey = { research: 'owner_user_id', news: 'author_user_id', managed_page: null }[kind];
  const publisherCheck =
    independent && authorKey ? `OR NEW.reviewed_by_user_id = NEW.${authorKey}` : '';
  const reviewCheck = independent
    ? kind === 'managed_page'
      ? `AND (reviewer_user_id IS DISTINCT FROM translator_user_id OR
          (NEW.page_type='about' AND locale='en' AND reviewer_user_id=NEW.reviewed_by_user_id))`
      : 'AND reviewer_user_id IS DISTINCT FROM translator_user_id'
    : 'AND reviewer_user_id IS NOT NULL';

  const newsChecks =
    kind === 'news'
      ? `
    IF jsonb_array_length(NEW.source_links) < 1 THEN
      RAISE EXCEPTION 'News publication requires a source';
    END IF;`
      : '';
  const researchChecks =
    kind === 'research'
      ? `
    IF NOT EXISTS (SELECT 1 FROM research_contributors WHERE research_publication_id=NEW.id) THEN
      RAISE EXCEPTION 'Research publication requires a contributor';
    END IF;
    IF EXISTS (
      SELECT 1 FROM research_media rm JOIN media_assets m ON m.id=rm.media_asset_id
      WHERE rm.research_publication_id=NEW.id AND m.processing_status <> 'approved'
    ) THEN RAISE EXCEPTION 'Research publication contains unapproved media'; END IF;`
      : '';

  return `
    CREATE OR REPLACE FUNCTION enforce_${kind}_publication() RETURNS trigger AS $$
    BEGIN
      IF NEW.status = 'published' AND OLD.status IS DISTINCT FROM 'published' THEN
        IF NEW.reviewed_by_user_id IS NULL ${publisherCheck} THEN
          RAISE EXCEPTION 'Publication requires ${independent && authorKey ? 'an independent reviewer' : 'an identified publisher'}';
        END IF;
        ${newsChecks}
        IF NOT EXISTS (
          SELECT 1 FROM ${kind}_translations WHERE ${translationKey}=NEW.id
          AND status='published' ${reviewCheck}
        ) THEN RAISE EXCEPTION 'Publication requires a published reviewed translation'; END IF;
        ${researchChecks}
        NEW.published_at := COALESCE(NEW.published_at, now());
      END IF;
      RETURN NEW;
    END;
    $$ LANGUAGE plpgsql
  `;
}
