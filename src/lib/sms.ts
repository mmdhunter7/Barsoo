// Builds the SMS texts sent after a mission or service plan is registered.
import { formatJalali, toFaDigits } from "@/lib/fa";

export type MissionKind = "morning" | "afternoon" | "mission";

export const MISSION_KIND_LABEL: Record<MissionKind, string> = {
  morning: "سرویس صبح",
  afternoon: "سرویس عصر",
  mission: "ماموریت",
};

export type SmsMission = {
  kind: MissionKind;
  date: string; // YYYY-MM-DD
  departureTime: string; // HH:MM
  originLabel: string;
  destinationLabel: string;
  driverName: string;
  driverPhone?: string | null;
  vehicleLabel?: string | null;
  stops: { name: string; eta?: string | null; address?: string | null }[];
};

function dateFa(date: string): string {
  return formatJalali(`${date}T12:00:00Z`, { weekday: "long", month: "long", day: "numeric" });
}

export function buildDriverSms(m: SmsMission): string {
  const names = m.stops.length
    ? m.stops.map((s, i) => `${toFaDigits(i + 1)}- ${s.name}${s.eta ? ` (${toFaDigits(s.eta.slice(0, 5))})` : ""}`).join("، ")
    : "—";
  return [
    `برسو | ${MISSION_KIND_LABEL[m.kind]} ${dateFa(m.date)}`,
    `${m.driverName} عزیز`,
    `ساعت حرکت: ${toFaDigits(m.departureTime.slice(0, 5))}`,
    `مبدا: ${m.originLabel}`,
    `مقصد: ${m.destinationLabel}`,
    `مسافران: ${names}`,
  ].join("\n");
}

export function buildPassengerSms(m: SmsMission, stop: SmsMission["stops"][number]): string {
  const pickup = m.kind === "afternoon" ? m.originLabel : stop.address || m.originLabel;
  const drop = m.kind === "afternoon" ? stop.address || m.destinationLabel : m.destinationLabel;
  const time = stop.eta && m.kind !== "afternoon" ? stop.eta : m.departureTime;
  return [
    `برسو | ${MISSION_KIND_LABEL[m.kind]} ${dateFa(m.date)}`,
    `${stop.name} عزیز`,
    `ساعت حرکت: ${toFaDigits(time.slice(0, 5))}`,
    `مبدا: ${pickup}`,
    `مقصد: ${drop}`,
    `راننده: ${m.driverName}${m.driverPhone ? ` ${toFaDigits(m.driverPhone)}` : ""}${m.vehicleLabel ? ` — ${m.vehicleLabel}` : ""}`,
  ].join("\n");
}

/** Normalizes Iranian mobile numbers to 09xxxxxxxxx; returns null when invalid. */
export function normalizeIranMobile(raw: string | null | undefined): string | null {
  if (!raw) return null;
  const digits = raw
    .replace(/[۰-۹]/g, (d) => String("۰۱۲۳۴۵۶۷۸۹".indexOf(d)))
    .replace(/[٠-٩]/g, (d) => String("٠١٢٣٤٥٦٧٨٩".indexOf(d)))
    .replace(/\D/g, "");
  let n = digits;
  if (n.startsWith("0098")) n = n.slice(4);
  else if (n.startsWith("98")) n = n.slice(2);
  if (n.startsWith("9")) n = `0${n}`;
  return /^09\d{9}$/.test(n) ? n : null;
}
