/** Privileged cleanup may only delete an object inside the target user's folder. */
export function ownedAvatarPath(path: string | null | undefined, userId: string): string | null {
  if (!path || !path.startsWith(`${userId}/`)) return null;
  const segments = path.split("/");
  if (segments.some((segment) => !segment || segment === "." || segment === "..") || /[\\%?#\u0000-\u001f]/.test(path)) return null;
  return path;
}

/** Database error details are never returned to account-management callers. */
export function personDatabaseError(message: string): string {
  if (/drivers_vehicle_unique/.test(message)) return "این خودرو به راننده دیگری اختصاص دارد";
  return "ذخیره اطلاعات انجام نشد؛ اطلاعات واردشده را بررسی کنید";
}