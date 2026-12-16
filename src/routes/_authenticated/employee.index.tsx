import { createFileRoute } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { CalendarClock, Factory, Home, Moon, Sun } from "lucide-react";
import { PageHeader } from "@/components/app/AppShell";
import { UserAvatar } from "@/components/app/UserAvatar";
import { meQuery, myEmployeeQuery, settingsQuery } from "@/lib/queries";
import { formatTime, toFaDigits, TRANSPORT_PREF_LABEL } from "@/lib/fa";
import { MyService, shiftSummary, useMyMissions } from "@/components/missions/MyService";

export const Route = createFileRoute("/_authenticated/employee/")({
  head: () => ({ meta: [{ title: "پیشخوان کارمند · کارمند | برسو" }, { name: "description", content: "پیشخوان کارمند · کارمند در سامانهٔ حمل‌ونقل کارکنان مهندسی برسو." }, { property: "og:title", content: "پیشخوان کارمند · کارمند | برسو" }, { property: "og:description", content: "پیشخوان کارمند · کارمند در سامانهٔ حمل‌ونقل کارکنان مهندسی برسو." }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" }] }),
  loader: async ({ context }) => {
    const me = await context.queryClient.ensureQueryData(meQuery);
    if (me) await context.queryClient.ensureQueryData(myEmployeeQuery(me.id));
    await context.queryClient.ensureQueryData(settingsQuery);
  },
  component: EmployeeHome,
});

function EmployeeHome() {
  const { data: me } = useSuspenseQuery(meQuery);
  const { data: emp } = useSuspenseQuery(myEmployeeQuery(me!.id));
  const { data: settings } = useSuspenseQuery(settingsQuery);
  const { todays } = useMyMissions();
  if (!me) return null;

  return (
    <div>
      <PageHeader title={`سلام، ${me.profile.full_name}`} description="اطلاعات سرویس ایاب‌وذهاب شما" />
      <div className="grid gap-6 lg:grid-cols-[1fr_2fr]">
        <section className="rounded-3xl border bg-card p-6 text-center shadow-soft">
          <UserAvatar path={me.profile.avatar_url} name={me.profile.full_name} className="mx-auto h-24 w-24 text-2xl" />
          <h2 className="mt-4 text-xl font-bold">{me.profile.full_name}</h2>
          <p className="text-sm text-muted-foreground">{emp?.department || "—"} · کد پرسنلی {toFaDigits(me.profile.personnel_id) || "—"}</p>
          <div className="mt-6 space-y-3 text-right text-sm">
            <div className="rounded-2xl bg-muted p-4"><div className="flex items-center gap-2 text-muted-foreground"><Home className="h-4 w-4" /> نشانی منزل</div><div className="mt-1 font-semibold leading-7">{emp?.home_address || "ثبت نشده"}</div></div>
            <div className="rounded-2xl bg-muted p-4"><div className="text-muted-foreground">نوع سرویس</div><div className="mt-1 font-semibold">{TRANSPORT_PREF_LABEL[emp?.transport_preference ?? "both"]}</div></div>
          </div>
        </section>
        <div className="space-y-6">
          <div className="relative overflow-hidden rounded-3xl bg-gradient-hero p-6 text-navy-foreground shadow-elegant">
            <div className="absolute inset-0 grid-lines opacity-40" aria-hidden />
            <div className="relative flex items-center gap-4">
              <span className="grid h-14 w-14 place-items-center rounded-2xl bg-gradient-brand"><Factory className="h-6 w-6 text-primary-foreground" /></span>
              <div><div className="text-sm text-navy-foreground/70">محل کار</div><div className="text-lg font-bold">{settings?.workplace_name}</div><div className="text-sm text-navy-foreground/70">{settings?.workplace_address}</div></div>
            </div>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <Card icon={Sun} title="سرویس صبح" sub={`رسیدن به محل کار تا ${formatTime(settings?.morning_arrival_time)}`} status={shiftSummary(todays.find((m) => m.kind === "morning"), me.id)} />
            <Card icon={Moon} title="سرویس عصر" sub={`حرکت از محل کار ${formatTime(settings?.afternoon_departure_time)}`} status={shiftSummary(todays.find((m) => m.kind === "afternoon"), me.id)} />
          </div>
        </div>
      </div>
      <MyService employeeId={me.id} />
    </div>
  );
}

function Card({ icon: Icon, title, sub, status }: { icon: typeof Sun; title: string; sub: string; status: string | null }) {
  return (
    <div className="rounded-3xl border bg-card p-6 shadow-soft">
      <div className="flex items-center gap-3">
        <span className="grid h-11 w-11 place-items-center rounded-2xl bg-gradient-brand"><Icon className="h-5 w-5 text-primary-foreground" /></span>
        <div><h3 className="font-bold">{title}</h3><p className="text-xs text-muted-foreground">{sub}</p></div>
      </div>
      <p className={`mt-4 flex items-center gap-2 rounded-xl px-4 py-3 text-sm ${status ? "bg-success/15 font-bold text-foreground" : "bg-muted text-muted-foreground"}`}><CalendarClock className="h-4 w-4 shrink-0" /> {status ?? "برنامه امروز هنوز منتشر نشده است."}</p>
    </div>
  );
}
