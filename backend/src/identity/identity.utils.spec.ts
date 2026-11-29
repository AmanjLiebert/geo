import { describe, expect, it } from 'vitest';
import { VerifiedIdentity } from './identity-token-verifier';
import {
  createOpaqueToken,
  hashToken,
  identityMatchesInvitation,
  normalizeInvitationRecipient,
  tokenHashMatches,
} from './identity.utils';

const identity: VerifiedIdentity = {
  provider: 'firebase',
  subject: 'firebase-user',
  signInProvider: 'google.com',
  email: 'Teacher@Example.com',
  emailVerified: true,
  displayName: 'Teacher',
  authenticatedAt: new Date(),
  mfaVerified: false,
};

describe('identity security utilities', () => {
  it('creates random opaque tokens and verifies only matching hashes', () => {
    const token = createOpaqueToken();
    expect(token).toHaveLength(43);
    expect(tokenHashMatches(token, hashToken(token))).toBe(true);
    expect(tokenHashMatches(`${token}x`, hashToken(token))).toBe(false);
  });

  it('normalizes invitation email addresses', () => {
    expect(normalizeInvitationRecipient(' Teacher@Example.COM ')).toBe('teacher@example.com');
  });

  it('requires a matching verified email', () => {
    expect(identityMatchesInvitation(identity, 'teacher@example.com')).toBe(true);
    expect(
      identityMatchesInvitation({ ...identity, emailVerified: false }, 'teacher@example.com'),
    ).toBe(false);
    expect(identityMatchesInvitation(identity, 'another@example.com')).toBe(false);
  });
});
