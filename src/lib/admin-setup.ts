/** A private setup credential is required before any privileged account work. */
export function verifyAdminSetupCode(supplied: string | undefined, expected: string | undefined): void {
  if (!expected || expected.length < 8 || !supplied || supplied !== expected) {
    throw new Error('کد راه‌اندازی معتبر نیست');
  }
}