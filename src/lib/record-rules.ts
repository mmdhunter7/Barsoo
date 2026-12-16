export function folderDriver(folderId: string | null | undefined, driverId: string) {
  if (folderId && folderId !== driverId) throw new Error("ثبت فقط برای رانندهٔ همین پوشه مجاز است");
  return folderId || driverId;
}
export function expiryState(expiresOn: string, warningDays: number, today: string) {
  const days = Math.round((Date.parse(`${expiresOn}T12:00:00Z`) - Date.parse(`${today}T12:00:00Z`)) / 86400000);
  return { days, status: days < 0 ? "expired" : days <= warningDays ? "warning" : "valid" } as const;
}
export function searchTerm(value: string) { return value.trim().replace(/[%,()._*\\]/g, " ").replace(/\s+/g, " ").slice(0, 100); }
