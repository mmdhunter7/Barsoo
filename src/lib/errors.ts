/** Turns server-function and validation errors into a readable Persian message. */
export function readError(err: unknown): string {
  if (err instanceof Error) {
    try {
      const parsed = JSON.parse(err.message) as Array<{ message?: string }>;
      if (Array.isArray(parsed) && parsed[0]?.message) return parsed[0].message;
    } catch {
      /* not a validation payload */
    }
    return err.message;
  }
  return "خطای ناشناخته";
}
