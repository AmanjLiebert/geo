import { MigrationInterface, QueryRunner } from 'typeorm';

export class AboutDirectPublicationIntegrity1792651200000 implements MigrationInterface {
  name = 'AboutDirectPublicationIntegrity1792651200000';

  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE FUNCTION enforce_managed_page_translation_review() RETURNS trigger AS $$
      BEGIN
        IF NEW.status IN ('reviewed', 'published') AND (
          NEW.reviewer_user_id IS NULL OR (
            NEW.reviewer_user_id IS NOT DISTINCT FROM NEW.translator_user_id AND NOT (
              NEW.status = 'published' AND NEW.locale = 'en' AND EXISTS (
                SELECT 1 FROM managed_pages WHERE id=NEW.managed_page_id AND page_type='about'
              )
            )
          )
        ) THEN
          RAISE EXCEPTION 'Reviewed translations require an independent reviewer';
        END IF;
        RETURN NEW;
      END;
      $$ LANGUAGE plpgsql
    `);
    await replaceTranslationTrigger(queryRunner, 'enforce_managed_page_translation_review');
    await queryRunner.query(managedPagePublication(true));
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(managedPagePublication(false));
    await replaceTranslationTrigger(queryRunner, 'enforce_independent_translation_review');
    await queryRunner.query('DROP FUNCTION enforce_managed_page_translation_review()');
  }
}

async function replaceTranslationTrigger(queryRunner: QueryRunner, functionName: string) {
  const scopeColumns =
    functionName === 'enforce_managed_page_translation_review' ? ', locale, managed_page_id' : '';
  await queryRunner.query(`
    DROP TRIGGER "trg_managed_page_translations_independent_review" ON "managed_page_translations";
    CREATE TRIGGER "trg_managed_page_translations_independent_review"
    BEFORE INSERT OR UPDATE OF status, translator_user_id, reviewer_user_id${scopeColumns}
    ON "managed_page_translations" FOR EACH ROW EXECUTE FUNCTION ${functionName}()
  `);
}

function managedPagePublication(allowDirectAbout: boolean): string {
  const aboutException = allowDirectAbout
    ? "OR (NEW.page_type='about' AND locale='en' AND reviewer_user_id=NEW.reviewed_by_user_id)"
    : '';
  return `
    CREATE OR REPLACE FUNCTION enforce_managed_page_publication() RETURNS trigger AS $$
    BEGIN
      IF NEW.status = 'published' AND OLD.status IS DISTINCT FROM 'published' THEN
        IF NEW.reviewed_by_user_id IS NULL THEN
          RAISE EXCEPTION 'Managed page publication requires a reviewer';
        END IF;
        IF NOT EXISTS (
          SELECT 1 FROM managed_page_translations WHERE managed_page_id=NEW.id
          AND status='published' AND (reviewer_user_id IS DISTINCT FROM translator_user_id ${aboutException})
        ) THEN RAISE EXCEPTION 'Managed page publication requires a published reviewed translation'; END IF;
        NEW.published_at := COALESCE(NEW.published_at, now());
      END IF;
      RETURN NEW;
    END;
    $$ LANGUAGE plpgsql
  `;
}
