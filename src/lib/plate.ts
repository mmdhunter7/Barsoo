import { toEnDigits } from "@/lib/fa";

export const PLATE_LETTERS = ["ب", "ج", "د", "س", "ص", "ط", "ع", "ق", "ل", "م", "ن", "و", "ه", "ی", "ت", "پ", "ث", "ز", "ش", "ف", "ک", "گ"] as const;
export type PlateParts = { first: string; letter: string; serial: string; region: string };

export function parsePlate(value: string): PlateParts | null {
  const normalized = toEnDigits(value).trim();
  const reversed = normalized.match(/^(\d{2})\s*ایران\s*(\d{3})\s*([بجدسصطعقلمنوهیتپثزشفکگ])\s*(\d{2})$/);
  if (reversed) return { first: reversed[4] ?? "", letter: reversed[3] ?? "ب", serial: reversed[2] ?? "", region: reversed[1] ?? "" };
  const match = normalized.match(/^(\d{0,2})\s*([بجدسصطعقلمنوهیتپثزشفکگ])\s*(\d{0,3})\s*ایران\s*(\d{0,2})$/);
  if (!match) return null;
  return { first: match[1] ?? "", letter: match[2] ?? "ب", serial: match[3] ?? "", region: match[4] ?? "" };
}

export function formatPlate(parts: PlateParts): string {
  return `${parts.first} ${parts.letter} ${parts.serial} ایران ${parts.region}`;
}

export function plateDigits(value: string, length: number): string {
  return toEnDigits(value).replace(/\D/g, "").slice(0, length);
}