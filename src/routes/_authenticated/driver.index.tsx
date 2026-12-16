import { createFileRoute } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { Bus, CalendarClock, Factory, MapPin, Moon, Sun, Wallet } from "lucide-react";
import { PageHeader, StatCard } from "@/components/app/AppShell";
import { UserAvatar } from "@/components/app/UserAvatar";
import { meQuery, myDriverQuery, settingsQuery } from "@/lib/queries";
import { formatTime, formatToman, toFaDigits } from "@/lib/fa";
import { MyService, shiftSummary, useMyMissions } from "@/components/missions/MyService";

export const Route = createFileRoute("/_authenticated/driver/")({
  head: () => ({ meta: [{ title: "پیشخوان راننده · راننده | برسو" }, { name: "description", content: "پیشخوان راننده · راننده در سامانهٔ حمل‌ونقل کارکنان مهندسی برسو." }, { property: "og:title", content: "پیشخوان راننده · راننده | برسو" }, { property: "og:description", content: "پیشخوان راننده · راننده در سامانهٔ حمل‌ونقل کارکنان مهندسی برسو." }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" }] }),
  loader: async ({ context }) => {
    const me = await context.queryClient.ensureQueryData(meQuery);
    if (me) await context.queryClient.ensureQueryData(myDriverQuery(me.id));
    await context.queryClient.ensureQueryData(settingsQuery);
  },
  component: DriverHome,
});

function DriverHome() {
  const { data: me } = useSuspenseQuery(meQuery);
  const { data: driver } = useSuspenseQuery(myDriverQuery(me!.id));
  const { data: settings } = useSuspenseQuery(settingsQuery);
  if (!me) return null;
  const v = driver?.vehicle;
  const { todays } = useMyMissions();

  return (
    <div>
      <PageHeader title={`سلام، ${me.profile.full_name}`} description="برنامه و اطلاعات کاری شما" />
      <div className="grid gap-6 lg:grid-cols-[1fr_2fr]">
        <section className="rounded-3xl border bg-card p-6 text-center shadow-soft">
          <UserAvatar path={me.profile.avatar_url} name={me.profile.full_name} className="mx-auto h-24 w-24 text-2xl" />
          <h2 className="mt-4 text-xl font-bold">{me.profile.full_name}</h2>
          <p className="text-sm text-muted-foreground">کد پرسنلی: {toFaDigits(me.profile.personnel_id) || "—"}</p>
          <p className="text-sm text-muted-foreground">تلفن: {toFaDigits(me.profile.phone) || "—"}</p>
          <div className="mt-6 rounded-2xl bg-gradient-hero p-5 text-right text-navy-foreground">
            <div className="flex items-center gap-2 text-sm text-navy-foreground/70"><Bus className="h-4 w-4" /> خودروی من</div>
            {v ? (
              <>
                <div className="mt-2 text-lg font-bold">{v.model}</div>
                <div className="mt-2 inline-block rounded-lg border-2 border-navy-foreground/70 px-3 py-1 text-sm font-bold">{toFaDigits(v.plate_number)}</div>
                <div className="mt-2 text-sm text-navy-foreground/70">ظرفیت {toFaDigits(v.capacity)} نفر</div>
              </>
            ) : (
              <div className="mt-2 text-sm">هنوز خودرویی به شما اختصاص داده نشده است.</div>
            )}
          </div>
        </section>
        <div className="space-y-6">
          <div className="grid gap-4 sm:grid-cols-2">
            <StatCard label="حقوق ثابت ماهانه" value={formatToman(driver?.monthly_salary ?? 0)} icon={Wallet} />
            <StatCard label="مقصد سرویس" value={settings?.workplace_name ?? "—"} icon={Factory} tone="bg-gradient-violet" />
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <ScheduleCard icon={Sun} title="سرویس صبح امروز" time={`رسیدن تا ${formatTime(settings?.morning_arrival_time)}`} status={shiftSummary(todays.find((m) => m.kind === "morning"))} />
            <ScheduleCard icon={Moon} title="سرویس عصر امروز" time={`حرکت از ${formatTime(settings?.afternoon_departure_time)}`} status={shiftSummary(todays.find((m) => m.kind === "afternoon"))} />
          </div>
          {driver?.start_address ? (
            <div className="flex items-center gap-3 rounded-3xl border bg-card p-5 shadow-soft">
              <MapPin className="h-5 w-5 text-primary" />
              <div><div className="text-xs text-muted-foreground">محل شروع حرکت</div><div className="font-semibold">{driver.start_address}</div></div>
            </div>
          ) : null}
        </div>
      </div>
      <MyService />
    </div>
  );
}

function ScheduleCard({ icon: Icon, title, time, status }: { icon: typeof Sun; title: string; time: string; status: string | null }) {
  return (
    <div className="rounded-3xl border bg-card p-6 shadow-soft">
      <div className="flex items-center gap-3">
        <span className="grid h-11 w-11 place-items-center rounded-2xl bg-gradient-brand"><Icon className="h-5 w-5 text-primary-foreground" /></span>
        <div><h3 className="font-bold">{title}</h3><p className="text-xs text-muted-foreground">{time}</p></div>
      </div>
      <p className={`mt-4 flex items-center gap-2 rounded-xl px-4 py-3 text-sm ${status ? "bg-success/15 font-bold text-foreground" : "bg-muted text-muted-foreground"}`}>
        <CalendarClock className="h-4 w-4 shrink-0" /> {status ?? "برنامه امروز هنوز منتشر نشده است."}
      </p>
    </div>
  );
}
