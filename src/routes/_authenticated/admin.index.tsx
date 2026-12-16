import { createFileRoute, Link } from "@tanstack/react-router";
import { useState } from "react";
import { useSuspenseQuery } from "@tanstack/react-query";
import { ArrowLeft, Award, Bus, Calculator, CalendarClock, ClipboardList, Eye, EyeOff, Factory, MapPinOff, MessageSquareText, Plane, Route as RouteIcon, Send, Settings, ShieldCheck, Users, UsersRound, Wallet } from "lucide-react";
import { PageHeader, StatCard } from "@/components/app/AppShell";
import { driversQuery, employeesQuery, meQuery, settingsQuery, vehiclesQuery } from "@/lib/queries";
import { formatTime, formatToman, toFaDigits, TRANSPORT_PREF_LABEL } from "@/lib/fa";

export const Route = createFileRoute("/_authenticated/admin/")({
  head: () => ({ meta: [{ title: "داشبورد مدیریت · مدیر | برسو" }, { name: "description", content: "داشبورد مدیریت · مدیر در سامانهٔ حمل‌ونقل کارکنان مهندسی برسو." }, { property: "og:title", content: "داشبورد مدیریت · مدیر | برسو" }, { property: "og:description", content: "داشبورد مدیریت · مدیر در سامانهٔ حمل‌ونقل کارکنان مهندسی برسو." }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" }] }),
  loader: ({ context }) =>
    Promise.all([
      context.queryClient.ensureQueryData(driversQuery),
      context.queryClient.ensureQueryData(employeesQuery),
      context.queryClient.ensureQueryData(vehiclesQuery),
      context.queryClient.ensureQueryData(settingsQuery),
    ]),
  component: AdminDashboard,
});

const QUICK_GROUPS = [
  {
    title: "عملیات و سفر",
    description: "برنامه‌ریزی، سوابق و سفرهای پروازی",
    items: [
      { to: "/admin/planning", label: "چینش هوشمند", description: "چیدمان سرویس‌های رفت و برگشت", icon: RouteIcon },
      { to: "/admin/missions", label: "مأموریت‌ها", description: "پوشه و ثبت کارکرد رانندگان", icon: CalendarClock },
      { to: "/admin/standby", label: "در اختیار", description: "ثبت و مرور سوابق در اختیاری", icon: ClipboardList },
      { to: "/admin/flights", label: "پروازها", description: "بلیط رفت و برگشت مسافران", icon: Plane },
    ],
  },
  {
    title: "افراد و ناوگان",
    description: "پرونده‌ها، خودروها و مدارک",
    items: [
      { to: "/admin/drivers", label: "رانندگان", description: "مشخصات، حقوق و خودروی راننده", icon: Users },
      { to: "/admin/employees", label: "کارکنان", description: "آدرس و نوع سرویس کارکنان", icon: UsersRound },
      { to: "/admin/vehicles", label: "خودروها", description: "پلاک، ظرفیت و وضعیت ناوگان", icon: Bus },
      { to: "/admin/documents", label: "بیمه و مدارک", description: "هشدار قبل از پایان اعتبار", icon: ShieldCheck },
    ],
  },
  {
    title: "مالی و ارتباطات",
    description: "حسابداری، پیام‌ها و تنظیمات",
    items: [
      { to: "/admin/accounting", label: "حسابداری رانندگان", description: "صورت‌وضعیت ماهانه، اکسل و چاپ", icon: Calculator },
      { to: "/admin/rewards", label: "پاداش و جریمه", description: "ثبت رویدادهای مالی و انضباطی", icon: Award },
      { to: "/admin/messages", label: "پیام‌ها", description: "گفت‌وگوی کارکنان با مدیریت", icon: MessageSquareText },
      { to: "/admin/sms", label: "پیامک", description: "پیگیری اعلان‌های ارسالی", icon: Send },
      { to: "/admin/settings", label: "تنظیمات", description: "محل کار، ساعات و اطلاعات شرکت", icon: Settings },
    ],
  },
] as const;

function AdminDashboard() {
  const { data: me } = useSuspenseQuery(meQuery);
  const { data: drivers } = useSuspenseQuery(driversQuery);
  const { data: employees } = useSuspenseQuery(employeesQuery);
  const { data: vehicles } = useSuspenseQuery(vehiclesQuery);
  const { data: settings } = useSuspenseQuery(settingsQuery);
  const [showSalary, setShowSalary] = useState(false);

  const activeEmployees = employees.filter((e) => e.profile.is_active);
  const activeDrivers = drivers.filter((d) => d.profile.is_active);
  const activeVehicles = vehicles.filter((v) => v.is_active);
  const capacity = activeDrivers.reduce((s, d) => s + (d.vehicle?.is_active ? d.vehicle.capacity : 0), 0);
  const riders = activeEmployees.filter((e) => e.transport_preference !== "none");
  const noCoords = riders.filter((e) => e.home_lat == null || e.home_lng == null).length;
  const salaryTotal = activeDrivers.reduce((s, d) => s + Number(d.monthly_salary ?? 0), 0);
  const total = activeEmployees.length;

  const women = activeEmployees.filter((e) => e.gender === "female").length;
  const men = activeEmployees.filter((e) => e.gender === "male").length;
  const genderRows = [
    { name: "آقایان", value: men },
    { name: "بانوان", value: women },
    { name: "نامشخص", value: total - men - women },
  ].filter((x) => x.value > 0);
  const prefRows = Object.entries(TRANSPORT_PREF_LABEL)
    .map(([k, name]) => ({ name, value: activeEmployees.filter((e) => e.transport_preference === k).length }))
    .filter((x) => x.value > 0);

  return (
    <div>
      <PageHeader title={`سلام، ${me?.profile.full_name ?? ""}`} description="نمای کلی وضعیت ناوگان و کارکنان برسو" />

      <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
        <StatCard label="کارکنان فعال" value={toFaDigits(total)} icon={UsersRound} hint={`${toFaDigits(riders.length)} نفر سرویس‌گیر`} />
        <StatCard label="رانندگان فعال" value={toFaDigits(activeDrivers.length)} icon={Users} tone="bg-gradient-violet" hint={`از ${toFaDigits(drivers.length)} راننده`} />
        <StatCard label="خودروهای فعال" value={toFaDigits(activeVehicles.length)} icon={Bus} tone="bg-gradient-sunrise" hint={`ظرفیت آماده: ${toFaDigits(capacity)} نفر`} />
        <StatCard
          label="جمع حقوق ثابت ماهانه"
          value={showSalary ? formatToman(salaryTotal) : "••••••"}
          icon={Wallet}
          action={
            <button type="button" onClick={() => setShowSalary((v) => !v)} className="inline-flex items-center gap-1 rounded-md bg-muted px-2 py-1 text-[11px] font-bold text-foreground transition hover:bg-accent">
              {showSalary ? <EyeOff className="h-3 w-3" /> : <Eye className="h-3 w-3" />} {showSalary ? "پنهان کردن" : "نمایش مبلغ"}
            </button>
          }
        />
      </div>

      {noCoords > 0 || capacity < riders.length ? (
        <div className="mt-4 space-y-2">
          {noCoords > 0 ? <Alert icon={MapPinOff} text={`${toFaDigits(noCoords)} کارمند هنوز مختصات منزل ندارند و در مسیریابی قرار نمی‌گیرند.`} to="/admin/employees" /> : null}
          {capacity < riders.length ? (
            <Alert icon={Bus} text={`ظرفیت خودروهای تخصیص‌یافته (${toFaDigits(capacity)} نفر) از تعداد کارکنان سرویس‌گیر (${toFaDigits(riders.length)} نفر) کمتر است.`} to="/admin/drivers" />
          ) : null}
        </div>
      ) : null}

      <section className="mt-7">
        <div className="mb-4 flex items-end justify-between gap-3">
          <div><h2 className="text-lg font-black">دسترسی سریع</h2><p className="mt-1 text-xs text-muted-foreground">بخش‌های اصلی سامانه، دسته‌بندی‌شده برای دسترسی راحت‌تر</p></div>
        </div>
        <div className="grid gap-4 xl:grid-cols-3">
          {QUICK_GROUPS.map((group) => (
            <section key={group.title} className="rounded-2xl border bg-card p-4 shadow-soft">
              <div className="mb-3 border-b pb-3"><h3 className="text-sm font-black">{group.title}</h3><p className="mt-1 text-[11px] text-muted-foreground">{group.description}</p></div>
              <div className="space-y-2">
                {group.items.map((item) => (
                  <Link key={item.to} to={item.to} className="group flex items-center gap-3 rounded-xl border border-transparent bg-muted/60 p-3 transition hover:border-primary/30 hover:bg-accent">
                    <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-gradient-brand-soft text-primary transition group-hover:bg-gradient-brand group-hover:text-primary-foreground"><item.icon className="h-4 w-4" /></span>
                    <span className="min-w-0 flex-1"><span className="block text-sm font-bold">{item.label}</span><span className="mt-0.5 block truncate text-[11px] text-muted-foreground">{item.description}</span></span>
                    <ArrowLeft className="h-4 w-4 shrink-0 text-muted-foreground transition group-hover:-translate-x-0.5 group-hover:text-primary" />
                  </Link>
                ))}
              </div>
            </section>
          ))}
        </div>
      </section>

      <div className="mt-6 grid gap-4 lg:grid-cols-3">
        <Breakdown title="ترکیب کارکنان" rows={genderRows} total={total} />
        <Breakdown title="نوع سرویس کارکنان" rows={prefRows} total={total} />
        <section className="relative overflow-hidden rounded-2xl bg-gradient-hero p-4 text-navy-foreground shadow-soft">
          <div className="flex items-center gap-2">
            <Factory className="h-4 w-4 text-primary-glow" />
            <h2 className="text-sm font-bold">{settings?.workplace_name}</h2>
          </div>
          <p className="mt-1 text-xs leading-6 text-navy-foreground/70">{settings?.workplace_address}</p>
          <div className="mt-3 grid grid-cols-2 gap-2 text-sm">
            <div className="rounded-xl glass-dark px-3 py-2"><div className="text-[11px] text-navy-foreground/60">رسیدن صبح</div><div className="font-bold">{formatTime(settings?.morning_arrival_time)}</div></div>
            <div className="rounded-xl glass-dark px-3 py-2"><div className="text-[11px] text-navy-foreground/60">حرکت عصر</div><div className="font-bold">{formatTime(settings?.afternoon_departure_time)}</div></div>
          </div>
        </section>
      </div>
    </div>
  );
}

function Breakdown({ title, rows, total }: { title: string; rows: { name: string; value: number }[]; total: number }) {
  return (
    <section className="rounded-2xl border bg-card p-4 shadow-soft">
      <h2 className="text-sm font-bold">{title}</h2>
      {rows.length ? (
        <ul className="mt-3 space-y-2.5">
          {rows.map((r) => (
            <li key={r.name} className="text-xs">
              <div className="flex items-center justify-between">
                <span className="text-muted-foreground">{r.name}</span>
                <b>{toFaDigits(r.value)} نفر</b>
              </div>
              <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-muted">
                <div className="h-full rounded-full bg-primary" style={{ width: `${total ? Math.round((r.value / total) * 100) : 0}%` }} />
              </div>
            </li>
          ))}
        </ul>
      ) : (
        <p className="mt-3 text-xs text-muted-foreground">هنوز کارمندی ثبت نشده است.</p>
      )}
    </section>
  );
}

function Alert({ icon: Icon, text, to }: { icon: typeof Bus; text: string; to: "/admin/employees" | "/admin/drivers" }) {
  return (
    <Link to={to} className="flex items-center gap-2 rounded-xl border border-warning/40 bg-warning/10 px-3 py-2 text-xs transition hover:bg-warning/20">
      <Icon className="h-4 w-4 shrink-0 text-warning-foreground" />
      <span className="flex-1">{text}</span>
      <ArrowLeft className="h-3.5 w-3.5" />
    </Link>
  );
}
