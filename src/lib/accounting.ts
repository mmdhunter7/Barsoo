export const JALALI_MONTHS = [
  "فروردین",
  "اردیبهشت",
  "خرداد",
  "تیر",
  "مرداد",
  "شهریور",
  "مهر",
  "آبان",
  "آذر",
  "دی",
  "بهمن",
  "اسفند",
] as const;

export type PayrollMission = {
  id: string;
  mission_date: string;
  origin_label: string;
  destination_label: string;
  fee: number | null;
};

export type PayrollStandby = {
  id: string;
  duty_date: string;
  notes: string | null;
  fee: number | null;
};

function parts(date: Date, timeZone: string) {
  const formatted = new Intl.DateTimeFormat("en-US-u-ca-persian-nu-latn", {
    timeZone,
    year: "numeric",
    month: "numeric",
    day: "numeric",
  }).formatToParts(date);
  const value = (type: Intl.DateTimeFormatPartTypes) => Number(formatted.find((part) => part.type === type)?.value);
  return { year: value("year"), month: value("month"), day: value("day") };
}

export function currentJalaliMonth(now = new Date()): string {
  const current = parts(now, "Asia/Tehran");
  return `${current.year}-${String(current.month).padStart(2, "0")}`;
}

export function parseJalaliMonth(month: string): { year: number; month: number } {
  const match = /^(\d{4})-(0[1-9]|1[0-2])$/.exec(month);
  if (!match) throw new Error("ماه حسابداری معتبر نیست");
  const year = Number(match[1]);
  if (year < 1200 || year > 1600) throw new Error("سال حسابداری معتبر نیست");
  return { year, month: Number(match[2]) };
}

function firstGregorianDay(year: number, month: number): Date {
  const gregorianYear = year + 621 + (month >= 11 ? 1 : 0);
  const gregorianMonth = month <= 10 ? month + 1 : month - 11;
  const approximate = Date.UTC(gregorianYear, gregorianMonth, 20, 12);
  for (let offset = -40; offset <= 40; offset++) {
    const candidate = new Date(approximate + offset * 86_400_000);
    const jalali = parts(candidate, "UTC");
    if (jalali.year === year && jalali.month === month && jalali.day === 1) return candidate;
  }
  throw new Error("تبدیل ماه حسابداری انجام نشد");
}

function isoDay(date: Date): string {
  return date.toISOString().slice(0, 10);
}

export function jalaliMonthRange(monthKey: string) {
  const { year, month } = parseJalaliMonth(monthKey);
  const first = firstGregorianDay(year, month);
  const next = month === 12 ? firstGregorianDay(year + 1, 1) : firstGregorianDay(year, month + 1);
  return {
    from: isoDay(first),
    to: isoDay(new Date(next.getTime() - 86_400_000)),
    label: `${JALALI_MONTHS[month - 1]} ${year}`,
  };
}

export function shiftJalaliMonth(monthKey: string, amount: number): string {
  const { year, month } = parseJalaliMonth(monthKey);
  const absolute = year * 12 + month - 1 + amount;
  return `${Math.floor(absolute / 12)}-${String((absolute % 12) + 1).padStart(2, "0")}`;
}

export function recentJalaliMonths(count = 24, now = new Date()): string[] {
  const current = currentJalaliMonth(now);
  return Array.from({ length: count }, (_, index) => shiftJalaliMonth(current, -index));
}

function fee(value: number | null): number {
  return value !== null && Number.isFinite(value) && value >= 0 ? value : 0;
}

export function calculatePayroll(
  salary: number,
  missions: Array<Pick<PayrollMission, "fee">>,
  standby: Array<Pick<PayrollStandby, "fee">>,
) {
  const missionTotal = missions.reduce((sum, row) => sum + fee(row.fee), 0);
  const standbyTotal = standby.reduce((sum, row) => sum + fee(row.fee), 0);
  const fixedSalary = fee(salary);
  return {
    fixedSalary,
    missionCount: missions.length,
    missionTotal,
    standbyCount: standby.length,
    standbyTotal,
    grandTotal: fixedSalary + missionTotal + standbyTotal,
    unpricedMissionCount: missions.filter((row) => row.fee === null).length,
    unpricedStandbyCount: standby.filter((row) => row.fee === null).length,
  };
}

export function buildPayrollPayload(input: {
  driverId: string;
  driverName: string;
  month: string;
  salary: number;
  missions: PayrollMission[];
  standby: PayrollStandby[];
}) {
  return {
    version: 1,
    driverId: input.driverId,
    driverName: input.driverName,
    month: input.month,
    monthLabel: jalaliMonthRange(input.month).label,
    ...calculatePayroll(input.salary, input.missions, input.standby),
    missions: input.missions,
    standby: input.standby,
  };
}

export type PayrollPayload = ReturnType<typeof buildPayrollPayload>;
