import { createHash, randomBytes, timingSafeEqual } from 'node:crypto';
import { VerifiedIdentity } from './identity-token-verifier';

export function createOpaqueToken(): string {
  return randomBytes(32).toString('base64url');
}

export function hashToken(token: string): string {
  return createHash('sha256').update(token, 'utf8').digest('hex');
}

export function tokenHashMatches(token: string, expectedHash: string): boolean {
  const actual = Buffer.from(hashToken(token), 'hex');
  const expected = Buffer.from(expectedHash, 'hex');
  return actual.length === expected.length && timingSafeEqual(actual, expected);
}

export function normalizeInvitationRecipient(email: string): string {
  return email.trim().toLowerCase();
}

export function identityMatchesInvitation(
  identity: VerifiedIdentity,
  normalizedRecipient: string,
): boolean {
  return (
    identity.emailVerified &&
    identity.email !== null &&
    normalizeInvitationRecipient(identity.email) === normalizedRecipient
  );
}
