import { MigrationInterface, QueryRunner } from 'typeorm';

export class CategoryRecordFormAvailability1792564800000 implements MigrationInterface {
  readonly name = 'CategoryRecordFormAvailability1792564800000';

  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE category_record_types ADD COLUMN archived_for_new_records_at timestamptz
    `);
  }

  down(): Promise<void> {
    return Promise.reject(
      new Error('Keep form availability history when rolling back the application.'),
    );
  }
}
