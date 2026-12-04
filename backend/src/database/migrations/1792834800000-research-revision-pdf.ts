import { MigrationInterface, QueryRunner } from 'typeorm';

export class ResearchRevisionPdf1792834800000 implements MigrationInterface {
  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE research_submissions DROP CONSTRAINT research_submissions_media_asset_id_key;
      CREATE UNIQUE INDEX ux_research_submissions_current_media
        ON research_submissions (media_asset_id) WHERE decision IS DISTINCT FROM 'rejected';
      CREATE INDEX ix_research_submissions_media ON research_submissions (media_asset_id);
    `);
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      DO $$ BEGIN
        IF EXISTS (SELECT 1 FROM research_submissions GROUP BY media_asset_id HAVING count(*) > 1) THEN
          RAISE EXCEPTION 'Research PDF revision history must be preserved';
        END IF;
      END $$;
      ALTER TABLE research_submissions ADD CONSTRAINT research_submissions_media_asset_id_key UNIQUE (media_asset_id);
      DROP INDEX ux_research_submissions_current_media;
      DROP INDEX ix_research_submissions_media;
    `);
  }
}
