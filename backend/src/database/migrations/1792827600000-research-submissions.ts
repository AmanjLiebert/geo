import { MigrationInterface, QueryRunner } from 'typeorm';

export class ResearchSubmissions1792827600000 implements MigrationInterface {
  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE media_assets ADD COLUMN research_upload boolean NOT NULL DEFAULT false;
      ALTER TABLE media_assets ADD CONSTRAINT ck_research_upload_scope CHECK (
        NOT research_upload OR (NOT map_upload AND media_kind = 'document' AND declared_content_type = 'application/pdf')
      );
      ALTER TABLE research_publications ADD COLUMN research_type varchar(100) CHECK (btrim(research_type) <> '');
      CREATE TABLE research_submissions (
        id uuid PRIMARY KEY,
        submitter_id uuid NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
        media_asset_id uuid NOT NULL UNIQUE REFERENCES media_assets(id) ON DELETE RESTRICT,
        previous_id uuid UNIQUE REFERENCES research_submissions(id) ON DELETE RESTRICT,
        publication_id uuid UNIQUE REFERENCES research_publications(id) ON DELETE RESTRICT,
        research_type varchar(100) NOT NULL CHECK (btrim(research_type) <> ''),
        title varchar(500) NOT NULL CHECK (btrim(title) <> ''),
        author varchar(240) NOT NULL CHECK (btrim(author) <> ''),
        decision varchar(16) CHECK (decision IN ('approved', 'rejected')),
        feedback varchar(2000),
        reviewer_id uuid REFERENCES users(id) ON DELETE RESTRICT,
        reviewed_at timestamptz,
        created_at timestamptz NOT NULL DEFAULT now(),
        CHECK (previous_id IS DISTINCT FROM id),
        CHECK ((decision IS NULL) = (reviewer_id IS NULL)),
        CHECK ((decision IS NULL) = (reviewed_at IS NULL)),
        CHECK ((decision IS NOT DISTINCT FROM 'approved') = (publication_id IS NOT NULL)),
        CHECK ((decision IS NOT DISTINCT FROM 'rejected') = (feedback IS NOT NULL)),
        CHECK (feedback IS NULL OR btrim(feedback) <> '')
      );
      CREATE INDEX ix_research_submissions_submitter ON research_submissions (submitter_id, created_at DESC, id);
      CREATE INDEX ix_research_submissions_review_queue ON research_submissions (created_at, id) WHERE decision IS NULL;
    `);
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      DO $$ BEGIN
        IF EXISTS (SELECT 1 FROM research_submissions) OR EXISTS (SELECT 1 FROM media_assets WHERE research_upload) THEN
          RAISE EXCEPTION 'Research submission history must be preserved';
        END IF;
        IF EXISTS (SELECT 1 FROM research_publications WHERE research_type IS NOT NULL) THEN
          RAISE EXCEPTION 'Research publication types must be preserved';
        END IF;
      END $$;
      DROP TABLE research_submissions;
      ALTER TABLE research_publications DROP COLUMN research_type;
      ALTER TABLE media_assets DROP CONSTRAINT ck_research_upload_scope, DROP COLUMN research_upload;
    `);
  }
}
