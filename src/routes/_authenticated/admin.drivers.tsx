import { createFileRoute, Link } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { useMemo, useState } from "react";
import { Pencil, Plus, Search, Users, ShieldCheck } from "lucide-react";
import { EmptyState, PageHeader } from "@/components/app/AppShell";
import { PersonDialog } from "@/components/app/PersonDialog";
import { UserAvatar } from "@/components/app/UserAvatar";
import { LicensePlate } from "@/components/app/LicensePlate";
import { ActiveToggle, StatusBadge } from "@/components/app/ActiveToggle";
import { DeletePersonButton } from "@/components/app/ConfirmDelete";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { driversQuery, vehiclesQuery, type DriverWithRefs } from "@/lib/queries";
import { formatToman, toFaDigits } from "@/lib/fa";

export const Route = createFileRoute("/_authenticated/admin/drivers")({
  head: () => ({ meta: [{ title: "مدیریت رانندگان · مدیر | برسو" }, { name: "description", content: "مدیریت رانندگان · مدیر در سامانهٔ حمل‌ونقل کارکنان مهندسی برسو." }, { property: "og:title", content: "مدیریت رانندگان · مدیر | برسو" }, { property: "og:description", content: "مدیریت رانندگان · مدیر در سامانهٔ حمل‌ونقل کارکنان مهندسی برسو." }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" }] }),
  loader: ({ context }) => Promise.all([context.queryClient.ensureQueryData(driversQuery), context.queryClient.ensureQueryData(vehiclesQuery)]),
  component: DriversPage,
});

function DriversPage() {
  const { data: drivers } = useSuspenseQuery(driversQuery);
  const { data: vehicles } = useSuspenseQuery(vehiclesQuery);
  const [q, setQ] = useState("");
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<DriverWithRefs | null>(null);

  const taken = useMemo(() => new Set(drivers.map((d) => d.vehicle_id).filter((v): v is string => Boolean(v))), [drivers]);
  const filtered = drivers.filter((d) => {
    const s = q.trim();
    if (!s) return true;
    return [d.profile.full_name, d.profile.username, d.profile.personnel_id, d.profile.phone, d.vehicle?.plate_number].some((x) => x?.includes(s));
  });

  return (
    <div>
      <PageHeader
        title="مدیریت رانندگان"
        description={`${toFaDigits(drivers.filter((d) => d.profile.is_active).length)} راننده فعال از ${toFaDigits(drivers.length)} راننده`}
        actions={
          <div className="flex flex-wrap gap-2"><Button asChild variant="outline"><Link to="/admin/documents"><ShieldCheck className="h-4 w-4" /> بیمه و مدارک</Link></Button>
          <Button variant="hero" onClick={() => { setEditing(null); setOpen(true); }}>
            <Plus /> افزودن راننده
          </Button>
          </div>
        }
      />
      {drivers.length === 0 ? (
        <EmptyState icon={Users} title="هنوز راننده‌ای ثبت نشده" text="نخستین راننده را با نام کاربری و رمز عبور اختصاصی ثبت کنید و خودرویش را مشخص کنید." action={<Button variant="hero" onClick={() => setOpen(true)}><Plus /> افزودن راننده</Button>} />
      ) : (
        <>
          <div className="relative mb-4 max-w-sm">
            <Search className="absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="جستجو با نام، کد پرسنلی، پلاک…" className="h-9 rounded-xl pr-10" />
          </div>
          <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
            {filtered.map((d) => (
              <article key={d.id} className="rounded-2xl border bg-card p-4 shadow-soft">
                <div className="flex items-center gap-3">
                  <UserAvatar path={d.profile.avatar_url} name={d.profile.full_name} className="h-10 w-10" />
                  <div className="min-w-0 flex-1">
                    <h3 className="truncate text-sm font-bold">{d.profile.full_name}</h3>
                    <p className="truncate text-xs text-muted-foreground" dir="ltr">@{d.profile.username}</p>
                  </div>
                  <StatusBadge active={d.profile.is_active} />
                </div>
                <dl className="mt-3 grid grid-cols-2 gap-x-4 gap-y-2 text-xs">
                  <Info k="کد پرسنلی" v={toFaDigits(d.profile.personnel_id) || "—"} />
                  <Info k="تلفن" v={toFaDigits(d.profile.phone) || "—"} />
                  <Info k="تماس ضروری" v={toFaDigits(d.emergency_phone) || "ثبت نشده"} />
                  <Info k="خودرو" v={d.vehicle ? `${d.vehicle.model} · ${toFaDigits(d.vehicle.capacity)} نفر` : "تخصیص نیافته"} />
                  <Info k="حقوق ثابت" v={formatToman(d.monthly_salary)} wide />
                </dl>
                 {d.vehicle ? <div className="mt-3"><LicensePlate value={d.vehicle.plate_number} /></div> : null}
                <div className="mt-3 flex items-center gap-2 border-t pt-3">
                  <ActiveToggle id={d.id} active={d.profile.is_active} queryKey="drivers" />
                  <span className="flex-1 text-xs text-muted-foreground">{d.profile.is_active ? "فعال" : "غیرفعال"}</span>
                  <Button variant="soft" size="sm" onClick={() => { setEditing(d); setOpen(true); }}>
                    <Pencil /> ویرایش
                  </Button>
                  <DeletePersonButton id={d.id} name={d.profile.full_name} kind="driver" />
                </div>
              </article>
            ))}
          </div>
        </>
      )}
      <PersonDialog role="driver" open={open} onOpenChange={setOpen} driver={editing} vehicles={vehicles.filter((v) => v.is_active)} takenVehicleIds={taken} />
    </div>
  );
}

function Info({ k, v, wide }: { k: string; v: string; wide?: boolean }) {
  return (
    <div className={`min-w-0 ${wide ? "col-span-2" : ""}`}>
      <dt className="text-[11px] text-muted-foreground">{k}</dt>
      <dd className="truncate font-semibold">{v}</dd>
    </div>
  );
}
