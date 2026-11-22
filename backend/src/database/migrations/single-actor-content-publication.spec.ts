import type { QueryRunner } from 'typeorm';
import { describe, expect, it, vi } from 'vitest';
import { SingleActorContentPublication1792737600000 } from './1792737600000-single-actor-content-publication';

describe('single-actor content publication', () => {
  it('keeps actor attribution and publication requirements without comparing authors and reviewers', async () => {
    const query = vi.fn().mockResolvedValue(undefined);
    await new SingleActorContentPublication1792737600000().up({ query } as unknown as QueryRunner);
    const sql = query.mock.calls.flat().join('\n');
    expect(sql).toContain('NEW.reviewed_by_user_id IS NULL');
    expect(sql).toContain('reviewer_user_id IS NOT NULL');
    expect(sql).toContain('verified_by_user_id IS NOT NULL');
    expect(sql).toContain('News publication requires a source');
    expect(sql).toContain('Research publication requires a contributor');
    expect(sql).toContain('Research publication contains unapproved media');
    expect(sql).not.toContain('IS DISTINCT FROM translator_user_id');
    expect(sql).not.toContain('verified_by_user_id <> created_by_user_id');
  });

  it('restores the previous policy on new writes and retains the About exception on rollback', async () => {
    const query = vi.fn().mockResolvedValue(undefined);
    await new SingleActorContentPublication1792737600000().down({
      query,
    } as unknown as QueryRunner);
    const sql = query.mock.calls.flat().join('\n');
    expect(sql).toContain('reviewer_user_id IS DISTINCT FROM translator_user_id');
    expect(sql).toContain("NEW.page_type='about' AND locale='en'");
    expect(sql).toContain('EXECUTE FUNCTION enforce_managed_page_translation_review()');
    expect(sql).toContain('NOT VALID');
  });
});
