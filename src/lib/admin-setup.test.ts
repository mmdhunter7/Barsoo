import { describe, expect, it } from 'vitest';
import { verifyAdminSetupCode } from './admin-setup';

describe('private administrator setup', () => {
  const credential = 'test-only-private-setup-credential';
  it('accepts the configured private setup code', () => {
    expect(() => verifyAdminSetupCode(credential, credential)).not.toThrow();
  });
  it('rejects an incorrect code', () => {
    expect(() => verifyAdminSetupCode('incorrect', credential)).toThrow('کد راه‌اندازی معتبر نیست');
  });
  it('rejects missing credentials rather than permitting public creation', () => {
    expect(() => verifyAdminSetupCode(undefined, credential)).toThrow();
    expect(() => verifyAdminSetupCode(credential, undefined)).toThrow();
    expect(() => verifyAdminSetupCode(undefined, undefined)).toThrow();
  });
  it('rejects an insecurely short configured code', () => {
    expect(() => verifyAdminSetupCode('short', 'short')).toThrow();
  });
});