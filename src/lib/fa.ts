// Persian formatting and account helpers shared by browser and server code.

const FA_DIGITS = "۰۱۲۳۴۵۶۷۸۹";

export function toFaDigits(value: string | number | null | undefined): string {
  if (value === null || value === undefined) return "";
  return String(value).replace(/\d/g, (d) => FA_DIGITS[Number(d)] ?? d);
}

export function toEnDigits(value: string): string {
  return value
    .replace(/[۰-۹]/g, (d) => String(FA_DIGITS.indexOf(d)))
    .replace(/[٠-٩]/g, (d) => String("٠١٢٣٤٥٦٧٨٩".indexOf(d)));
}

export function formatNumber(value: number | null | undefined): string {
  if (value === null || value === undefined || Number.isNaN(value)) return "۰";
  return new Intl.NumberFormat("fa-IR").format(value);
}

export function formatToman(value: number | null | undefined): string {
  return `${formatNumber(value ?? 0)} تومان`;
}

export function formatJalali(
  date: string | number | Date,
  options: Intl.DateTimeFormatOptions = { year: "numeric", month: "long", day: "numeric" },
): string {
  const d = date instanceof Date ? date : new Date(date);
  if (Number.isNaN(d.getTime())) return "";
  return new Intl.DateTimeFormat("fa-IR-u-ca-persian", options).format(d);
}

export function formatTime(value: string | null | undefined): string {
  if (!value) return "";
  return toFaDigits(value.slice(0, 5));
}

/** Usernames are latin letters, digits, dot, dash, underscore; 3–32 chars. */
export const USERNAME_PATTERN = /^[a-z0-9._-]{3,32}$/;

export function normalizeUsername(raw: string): string {
  return toEnDigits(raw).trim().toLowerCase();
}

export function isValidUsername(raw: string): boolean {
  return USERNAME_PATTERN.test(normalizeUsername(raw));
}

/** Sign-in uses a fixed internal address derived from the username; it never receives mail. */
export const ACCOUNT_EMAIL_DOMAIN = "barsoo.local";

export function usernameToEmail(raw: string): string {
  return `${normalizeUsername(raw)}@${ACCOUNT_EMAIL_DOMAIN}`;
}

export type AppRole = "admin" | "driver" | "employee";

export const ROLE_LABEL: Record<AppRole, string> = {
  admin: "مدیر سیستم",
  driver: "راننده",
  employee: "کارمند",
};

export const ROLE_HOME: Record<AppRole, "/admin" | "/driver" | "/employee"> = {
  admin: "/admin",
  driver: "/driver",
  employee: "/employee",
};

export const TRANSPORT_PREF_LABEL: Record<string, string> = {
  both: "رفت و برگشت",
  morning: "فقط سرویس صبح",
  afternoon: "فقط سرویس عصر",
  none: "بدون سرویس",
};

export type Gender = "male" | "female";
export const GENDER_LABEL: Record<Gender, string> = { male: "آقا", female: "خانم" };
export function genderLabel(g: string | null | undefined): string {
  return g === "male" || g === "female" ? GENDER_LABEL[g] : "نامشخص";
}
