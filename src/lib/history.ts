import { z } from "zod";

export const HISTORY_PAGE_SIZE = 20;
const calendarDate = z.iso.date();
export const historyFilterSchema = z.object({
  from: calendarDate,
  to: calendarDate,
  driverId: z.string().uuid().nullable().default(null),
  search: z.string().max(100).default(""),
  cursor: z.object({ date: calendarDate, id: z.string().uuid() }).nullable().default(null),
}).refine((v) => v.from <= v.to, "تاریخ پایان نباید قبل از تاریخ شروع باشد");
export type HistoryFilter = z.input<typeof historyFilterSchema>;
export function historyPage<T extends { id: string }>(rows: T[], dateOf: (row: T) => string) {
  const visible = rows.slice(0, HISTORY_PAGE_SIZE);
  const last = visible.at(-1);
  return { rows: visible, next: rows.length > HISTORY_PAGE_SIZE && last ? { date: dateOf(last), id: last.id } : null };
}