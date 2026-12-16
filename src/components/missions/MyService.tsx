import { useQuery } from "@tanstack/react-query";
import { CalendarClock, Loader2 } from "lucide-react";
import { MissionCard } from "@/components/missions/MissionView";
import { upcomingMissionsQuery, type MissionWithStops } from "@/lib/queries";
import { iranToday } from "@/lib/time";
import { toFaDigits } from "@/lib/fa";

export function useMyMissions() {
  const today = iranToday();
  const q = useQuery(upcomingMissionsQuery(today));
  const all = (q.data ?? []).filter((m) => m.status !== "cancelled");
  return { today, loading: q.isLoading, all, todays: all.filter((m) => m.mission_date === today) };
}

/** One-line summary of a published shift for the small schedule cards. */
export function shiftSummary(m: MissionWithStops | undefined, employeeId?: string): string | null {
  if (!m) return null;
  if (employeeId) {
    const stop = m.stops.find((s) => s.employee_id === employeeId);
    const when = stop?.eta ?? m.departure_time;
    return `راننده: ${m.driver_name} — ${m.kind === "afternoon" ? "حرکت" : "سوار شدن"} ساعت ${toFaDigits(when.slice(0, 5))}`;
  }
  return `حرکت ساعت ${toFaDigits(m.departure_time.slice(0, 5))} — ${toFaDigits(m.stops.length)} مسافر`;
}

export function MyService({ employeeId }: { employeeId?: string }) {
  const { loading, all } = useMyMissions();
  return (
    <section className="mt-8">
      <h2 className="mb-4 flex items-center gap-2 text-lg font-bold"><CalendarClock className="h-5 w-5 text-primary" /> سرویس‌ها و ماموریت‌های من</h2>
      {loading ? (
        <div className="grid place-items-center rounded-3xl border bg-card py-12"><Loader2 className="h-6 w-6 animate-spin text-primary" /></div>
      ) : all.length ? (
        <div className="space-y-4">
          {all.map((m, i) => <MissionCard key={m.id} mission={m} index={i} showMap={i === 0} {...(employeeId ? { highlightEmployeeId: employeeId } : {})} />)}
        </div>
      ) : (
        <p className="rounded-3xl border border-dashed bg-card px-6 py-10 text-center text-muted-foreground">هنوز برنامه‌ای برای امروز و روزهای آینده منتشر نشده است.</p>
      )}
    </section>
  );
}
