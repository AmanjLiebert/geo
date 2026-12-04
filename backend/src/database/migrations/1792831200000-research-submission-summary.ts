import type { MigrationInterface, QueryRunner } from 'typeorm';

export class ResearchSubmissionSummary1792831200000 implements MigrationInterface {
  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`ALTER TABLE research_submissions ADD COLUMN summary varchar(2000)`);
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DO $$ BEGIN
      IF EXISTS (SELECT 1 FROM research_submissions WHERE summary IS NOT NULL) THEN
        RAISE EXCEPTION 'Research submission summaries must be preserved';
      END IF;
    END $$`);
    await queryRunner.query(`ALTER TABLE research_submissions DROP COLUMN summary`);
  }
}
