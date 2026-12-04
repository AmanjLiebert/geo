import type { MigrationInterface, QueryRunner } from 'typeorm';

export class VisitorMap1792824000000 implements MigrationInterface {
  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE media_assets ADD COLUMN map_upload boolean NOT NULL DEFAULT false`,
    );
    await queryRunner.query(`
      CREATE TABLE visitor_map_entries (
        id uuid PRIMARY KEY,
        owner_user_id uuid NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
        record_id uuid REFERENCES scientific_records(id) ON DELETE RESTRICT,
        record_location_id uuid,
        media_asset_id uuid REFERENCES media_assets(id) ON DELETE RESTRICT,
        place_name varchar(240) NOT NULL CHECK (btrim(place_name) <> ''),
        description varchar(2000),
        latitude double precision CHECK (latitude BETWEEN -85 AND 85),
        longitude double precision CHECK (longitude BETWEEN -180 AND 180),
        approximate boolean NOT NULL DEFAULT false,
        published boolean NOT NULL DEFAULT false,
        created_at timestamptz NOT NULL DEFAULT now(),
        updated_at timestamptz NOT NULL DEFAULT now(),
        CHECK (
          (record_id IS NOT NULL AND record_location_id IS NOT NULL AND latitude IS NULL AND longitude IS NULL AND NOT approximate)
          OR (record_id IS NULL AND record_location_id IS NULL AND media_asset_id IS NOT NULL
              AND latitude IS NOT NULL AND longitude IS NOT NULL AND btrim(coalesce(description, '')) <> '')
        )
      )
    `);
    await queryRunner.query(
      `CREATE INDEX idx_visitor_map_owner ON visitor_map_entries (owner_user_id, updated_at DESC, id)`,
    );
    await queryRunner.query(
      `CREATE INDEX idx_visitor_map_published ON visitor_map_entries (updated_at DESC, id) WHERE published`,
    );
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DO $$ BEGIN
      IF EXISTS (SELECT 1 FROM visitor_map_entries) OR EXISTS (SELECT 1 FROM media_assets WHERE map_upload) THEN
        RAISE EXCEPTION 'Preserve visitor map entries and upload scope before reverting this migration';
      END IF;
    END $$`);
    await queryRunner.query(`DROP TABLE visitor_map_entries`);
    await queryRunner.query(`ALTER TABLE media_assets DROP COLUMN map_upload`);
  }
}
