import { QueryRunner } from 'typeorm';
import { describe, expect, it, vi } from 'vitest';
import { AboutDirectPublicationIntegrity1792651200000 } from './1792651200000-about-direct-publication-integrity';

describe('About publication integrity migration', () => {
  it('scopes direct publication to the About page and retains publisher attribution', async () => {
    const query = vi.fn().mockResolvedValue(undefined);
    await new AboutDirectPublicationIntegrity1792651200000().up({
      query,
    } as unknown as QueryRunner);
    const sql = query.mock.calls.flat().join('\n');
    expect(sql).toContain("NEW.status = 'published' AND NEW.locale = 'en'");
    expect(sql).toContain("id=NEW.managed_page_id AND page_type='about'");
    expect(sql).toContain('NEW.reviewer_user_id IS NULL');
    expect(sql).toContain('reviewer_user_id=NEW.reviewed_by_user_id');
    expect(sql).not.toContain('DROP FUNCTION enforce_independent_translation_review');
  });

  it('restores the original managed-page trigger policy on rollback', async () => {
    const query = vi.fn().mockResolvedValue(undefined);
    await new AboutDirectPublicationIntegrity1792651200000().down({
      query,
    } as unknown as QueryRunner);
    const sql = query.mock.calls.flat().join('\n');
    expect(sql).toContain('EXECUTE FUNCTION enforce_independent_translation_review()');
    expect(sql).toContain('reviewer_user_id IS DISTINCT FROM translator_user_id');
    expect(sql).not.toContain("page_type='about'");
  });
});
