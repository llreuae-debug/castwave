import { describe, expect, it, afterEach } from 'vitest';
import { isAdminEmail } from './admin';

describe('admin allowlist', () => {
  const orig = process.env.ADMIN_EMAILS;

  afterEach(() => {
    if (orig === undefined) delete process.env.ADMIN_EMAILS;
    else process.env.ADMIN_EMAILS = orig;
  });

  it('matches configured ADMIN_EMAILS case-insensitively', () => {
    process.env.ADMIN_EMAILS = 'boss@castwave.io, ops@castwave.io';
    expect(isAdminEmail('BOSS@castwave.io')).toBe(true);
    expect(isAdminEmail('ops@castwave.io')).toBe(true);
    expect(isAdminEmail('user@example.com')).toBe(false);
  });

  it('returns false when ADMIN_EMAILS is unset', () => {
    delete process.env.ADMIN_EMAILS;
    expect(isAdminEmail('boss@castwave.io')).toBe(false);
  });
});
