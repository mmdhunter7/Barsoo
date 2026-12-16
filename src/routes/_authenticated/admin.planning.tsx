import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useMemo, useState } from "react";
import { AlertTriangle, Bus, CheckCircle2, ChevronDown, Loader2, MapPinOff, Moon, Route as RouteIcon, Save, Sparkles, Sun, Users } from "lucide-react";
import { toast } from "sonner";
import { PageHeader } from "@/components/app/AppShell";
import { LeafletMap, routeTone, type MapLine, type MapMarker } from "@/components/map/LeafletMap";
import { MissionCard, missionsToMap } from "@/components/missions/MissionView";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { RestrictionsPanel } from "@/components/planning/RestrictionsPanel";
import { driversQuery, employeesQuery, missionsByDateQuery, restrictionsQuery, settingsQuery, type DriverWithRefs, type EmployeeWithRefs } from "@/lib/queries";
import { getRouteShapes, getTravelMatrix } from "@/lib/routing.functions";
import { saveMissions, sendMissionSms } from "@/lib/missions.functions";
import { costOf, isForbidden, mixesGroups, optimizeOrder, solveVrp, type VrpProblem } from "@/lib/vrp";
import { iranToday, stopTimes } from "@/lib/time";
import { isValidLatLng } from "@/lib/geo";
import { formatJalali, formatNumber, toFaDigits } from "@/lib/fa";
import { readError } from "@/lib/errors";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_authenticated/admin/planning")({
  head: () => ({ meta: [{ title: "چینش هوشمند سرویس‌ها · مدیر | برسو" }, { name: "description", content: "چینش هوشمند سرویس‌ها · مدیر در سامانهٔ حمل‌ونقل کارکنان مهندسی برسو." }, { property: "og:title", content: "چینش هوشمند سرویس‌ها · مدیر | برسو" }, { property: "og:description", content: "چینش هوشمند سرویس‌ها · مدیر در سامانهٔ حمل‌ونقل کارکنان مهندسی برسو." }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" }] }),
  loader: ({ context }) =>
    Promise.all([
      context.queryClient.ensureQueryData(driversQuery),
      context.queryClient.ensureQueryData(employeesQuery),
      context.queryClient.ensureQueryData(settingsQuery),
      context.queryClient.ensureQueryData(restrictionsQuery),
    ]),
  component: PlanningPage,
});

type Kind = "morning" | "afternoon";

type PlanRoute = {
  driverId: string;
  passengerIds: string[];
  distance: number; // m
  duration: number; // s
  times: { start: string; stops: string[]; end: string };
  coords: [number, number][] | null;
};

type Plan = {
  date: string;
  kind: Kind;
  problem: VrpProblem;
  durations: number[][];
  source: "road" | "estimate";
  approximateCells: number;
  routes: PlanRoute[];
  unassigned: string[];
};

const hasPoint = (lat: number | null, lng: number | null) => isValidLatLng(lat, lng);

/** From this many women riders in a shift, women get their own vehicles by default. */
const WOMEN_SEPARATE_THRESHOLD = 3;

function PlanningPage() {
  const { data: drivers } = useSuspenseQuery(driversQuery);
  const { data: employees } = useSuspenseQuery(employeesQuery);
  const { data: settings } = useSuspenseQuery(settingsQuery);
  const { data: restrictions } = useSuspenseQuery(restrictionsQuery);
  const queryClient = useQueryClient();
  const matrixFn = useServerFn(getTravelMatrix);
  const shapesFn = useServerFn(getRouteShapes);
  const saveFn = useServerFn(saveMissions);
  const smsFn = useServerFn(sendMissionSms);

  const days = useMemo(() => Array.from({ length: 7 }, (_, i) => iranToday(i)), []);
  const [date, setDate] = useState(days[0]!);
  const [kind, setKind] = useState<Kind>("morning");
  const [offEmployees, setOffEmployees] = useState<Set<string>>(new Set());
  const [offDrivers, setOffDrivers] = useState<Set<string>>(new Set());
  const [plan, setPlan] = useState<Plan | null>(null);
  const [busy, setBusy] = useState<null | "solve" | "save">(null);
  const [fit, setFit] = useState(0);
  const [separateWomen, setSeparateWomen] = useState<boolean | null>(null);

  const saved = useQuery(missionsByDateQuery(date));
  const savedOfKind = (saved.data ?? []).filter((m) => m.kind === kind);

  const workplace = { lat: settings?.workplace_lat ?? 29.9275, lng: settings?.workplace_lng ?? 56.5722 };
  const anchor = (kind === "morning" ? settings?.morning_arrival_time : settings?.afternoon_departure_time)?.slice(0, 5) ?? (kind === "morning" ? "07:00" : "16:00");

  const wantsShift = (e: EmployeeWithRefs) => e.profile.is_active && (e.transport_preference === "both" || e.transport_preference === kind);
  const riders = employees.filter((e) => wantsShift(e) && hasPoint(e.home_lat, e.home_lng));
  const ridersNoPoint = employees.filter((e) => wantsShift(e) && !hasPoint(e.home_lat, e.home_lng));
  const fleet = drivers.filter((d) => d.profile.is_active && d.vehicle?.is_active && hasPoint(d.start_lat, d.start_lng));
  const fleetBlocked = drivers.filter((d) => d.profile.is_active && !(d.vehicle?.is_active && hasPoint(d.start_lat, d.start_lng)));
  const activeRiders = riders.filter((e) => !offEmployees.has(e.id));
  const activeFleet = fleet.filter((d) => !offDrivers.has(d.id));
  const womenCount = activeRiders.filter((e) => e.gender === "female").length;
  // Many women riders → separate women-only services by default; the admin can override.
  const separate = separateWomen ?? womenCount >= WOMEN_SEPARATE_THRESHOLD;
  const capacity = activeFleet.reduce((s, d) => s + (d.vehicle?.capacity ?? 0), 0);

  const driverById = useMemo(() => new Map(drivers.map((d) => [d.id, d])), [drivers]);
  const empById = useMemo(() => new Map(employees.map((e) => [e.id, e])), [employees]);

  function stats(problem: VrpProblem, durations: number[][], driverId: string, ids: string[]) {
    const v = problem.vehicles.find((x) => x.id === driverId)!;
    const nodeOf = new Map(problem.passengers.map((p) => [p.id, p.node]));
    const seq = ids.map((id) => nodeOf.get(id)!);
    const path = problem.direction === "to_work" ? [v.node, ...seq, problem.depot] : [problem.depot, ...seq, v.node];
    const legs = path.slice(1).map((n, i) => durations[path[i]!]![n]!);
    return {
      distance: costOf(problem, driverId, ids),
      duration: legs.reduce((a, b) => a + b, 0),
      times: stopTimes({ kind, anchor, legSeconds: legs }),
    };
  }

  function routePoints(problem: VrpProblem, driverId: string, ids: string[]) {
    const d = driverById.get(driverId)!;
    const home = { lat: d.start_lat!, lng: d.start_lng! };
    const stops = ids.map((id) => {
      const e = empById.get(id)!;
      return { lat: e.home_lat!, lng: e.home_lng! };
    });
    return problem.direction === "to_work" ? [home, ...stops, workplace] : [workplace, ...stops, home];
  }

  async function fetchShapes(problem: VrpProblem, routes: PlanRoute[], only?: Set<string>) {
    const want = routes.filter((r) => r.passengerIds.length && (!only || only.has(r.driverId)));
    if (!want.length) return routes;
    try {
      const shapes = await shapesFn({ data: { routes: want.map((r) => routePoints(problem, r.driverId, r.passengerIds)) } });
      const byDriver = new Map(want.map((r, i) => [r.driverId, shapes[i]?.coords ?? null]));
      return routes.map((r) => (byDriver.has(r.driverId) ? { ...r, coords: byDriver.get(r.driverId) ?? null } : r));
    } catch {
      return routes;
    }
  }

  async function run() {
    let autoSave: Plan | null = null;
    if (!activeRiders.length) return void toast.error("مسافری برای این نوبت انتخاب نشده است");
    if (!activeFleet.length) return void toast.error("هیچ خودروی آماده‌ای (با راننده، ظرفیت و محل شروع) انتخاب نشده است");
    setBusy("solve");
    try {
      const points = [workplace, ...activeFleet.map((d) => ({ lat: d.start_lat!, lng: d.start_lng! })), ...activeRiders.map((e) => ({ lat: e.home_lat!, lng: e.home_lng! }))];
      const mx = await matrixFn({ data: { points } });
      const problem: VrpProblem = {
        matrix: mx.distances,
        depot: 0,
        direction: kind === "morning" ? "to_work" : "from_work",
        vehicles: activeFleet.map((d, i) => ({ id: d.id, node: 1 + i, capacity: d.vehicle!.capacity })),
        passengers: activeRiders.map((e, i) => ({ id: e.id, node: 1 + activeFleet.length + i, group: e.gender === "female" ? "female" : "male" })),
        separateGroups: separate,
        forbidden: restrictions.map((r) => [r.driver_id, r.employee_id] as [string, string]),
      };
      await new Promise((r) => setTimeout(r, 30));
      const sol = solveVrp(problem, { timeBudgetMs: 3000 });
      let routes: PlanRoute[] = sol.routes.map((r) => ({ driverId: r.vehicleId, passengerIds: r.passengerIds, coords: null, ...stats(problem, mx.durations, r.vehicleId, r.passengerIds) }));
      routes = await fetchShapes(problem, routes);
      const next: Plan = { date, kind, problem, durations: mx.durations, source: mx.source, approximateCells: mx.approximateCells, routes, unassigned: sol.unassigned };
      setPlan(next);
      setFit((f) => f + 1);
      autoSave = next;
      if (mx.source === "estimate") toast.warning("سرویس نقشهٔ جاده‌ای در دسترس نبود؛ چینش با فاصلهٔ تقریبی انجام شد. چند دقیقه بعد دوباره اجرا کنید.");
      else toast.success("چینش با کوتاه‌ترین مسیر جاده‌ای انجام شد");
    } catch (err) {
      toast.error(readError(err));
    } finally {
      setBusy(null);
    }
    // The arrangement is saved and published automatically once it is computed.
    if (autoSave) await save(autoSave, { keepPlan: true });
  }

  async function move(passengerId: string, from: string | null, to: string | null) {
    if (!plan || from === to) return;
    if (to && isForbidden(plan.problem, to, passengerId)) return void toast.error("این مسافر طبق محدودیت همسفری نباید با این راننده برود");
    if (to && mixesGroups(plan.problem, plan.routes.find((r) => r.driverId === to)?.passengerIds ?? [], passengerId)) return void toast.error("سرویس بانوان و آقایان جداست؛ این مسافر را به خودروی هم‌گروه منتقل کنید");
    const p = plan;
    let routes = p.routes.map((r) => ({ ...r, passengerIds: [...r.passengerIds] }));
    let unassigned = p.unassigned.filter((x) => x !== passengerId);
    if (from) {
      const r = routes.find((x) => x.driverId === from)!;
      r.passengerIds = optimizeOrder(p.problem, from, r.passengerIds.filter((x) => x !== passengerId)).passengerIds;
    }
    if (to) {
      const r = routes.find((x) => x.driverId === to)!;
      r.passengerIds = optimizeOrder(p.problem, to, [...r.passengerIds, passengerId]).passengerIds;
    } else unassigned = [...unassigned, passengerId];
    routes = routes.map((r) => (r.driverId === from || r.driverId === to ? { ...r, coords: null, ...stats(p.problem, p.durations, r.driverId, r.passengerIds) } : r));
    setPlan({ ...p, routes, unassigned });
    const updated = await fetchShapes(p.problem, routes, new Set([from, to].filter(Boolean) as string[]));
    setPlan((cur) => (cur === null ? cur : { ...cur, routes: updated }));
  }

  async function save(target: Plan | null = plan, opts: { keepPlan?: boolean } = {}) {
    const plan = target;
    if (!plan) return;
    const used = plan.routes.filter((r) => r.passengerIds.length);
    if (!used.length) return void toast.error("هیچ مسیری برای ذخیره وجود ندارد");
    setBusy("save");
    try {
      const wpLabel = settings?.workplace_name ?? "محل کار";
      const missions = used.map((r) => {
        const d = driverById.get(r.driverId)!;
        const home = { label: d.start_address || `منزل ${d.profile.full_name}`, lat: d.start_lat, lng: d.start_lng };
        const wp = { label: wpLabel, lat: workplace.lat, lng: workplace.lng };
        const [o, de] = plan.kind === "morning" ? [home, wp] : [wp, home];
        return {
          driverId: d.id,
          vehicleId: d.vehicle_id,
          driverName: d.profile.full_name,
          driverPhone: d.profile.phone,
          vehicleLabel: d.vehicle ? `${d.vehicle.model} — ${d.vehicle.plate_number}` : null,
          departureTime: r.times.start,
          arrivalTime: r.times.end,
          originLabel: o.label,
          originLat: o.lat,
          originLng: o.lng,
          destinationLabel: de.label,
          destinationLat: de.lat,
          destinationLng: de.lng,
          distanceKm: Math.round(r.distance / 10) / 100,
          durationMin: Math.round(r.duration / 60),
          routeGeometry: r.coords,
          notes: null,
          stops: r.passengerIds.map((id, i) => {
            const e = empById.get(id)!;
            return { employeeId: e.id, passengerName: e.profile.full_name, passengerPhone: e.profile.phone, address: e.home_address, lat: e.home_lat, lng: e.home_lng, eta: r.times.stops[i] ?? null };
          }),
        };
      });
      const { ids } = await saveFn({ data: { date: plan.date, kind: plan.kind, replacePlan: true, missions } });
      await queryClient.invalidateQueries({ queryKey: ["missions"] });
      toast.success("برنامه ذخیره و برای رانندگان و کارکنان منتشر شد");
      if (settings?.sms_enabled && settings.sms_auto_send) {
        const r = await smsFn({ data: { missionIds: ids } });
        toast.message(r.configured ? `پیامک‌ها: ${toFaDigits(r.sent)} ارسال، ${toFaDigits(r.failed)} ناموفق` : `${toFaDigits(r.queued)} پیامک آماده شد؛ پس از راه‌اندازی سامانهٔ پیامک ارسال می‌شوند.`);
        await queryClient.invalidateQueries({ queryKey: ["missions"] });
      }
      if (!opts.keepPlan) setPlan(null);
    } catch (err) {
      toast.error(readError(err));
    } finally {
      setBusy(null);
    }
  }

  // map content
  const mapData = useMemo(() => {
    if (!plan) return missionsToMap(savedOfKind);
    const markers: MapMarker[] = [{ id: "wp", lat: workplace.lat, lng: workplace.lng, tone: 0, shape: "depot", title: settings?.workplace_name ?? "محل کار" }];
    const lines: MapLine[] = [];
    plan.routes.forEach((r, i) => {
      const tone = routeTone(i);
      const d = driverById.get(r.driverId)!;
      markers.push({ id: `h-${r.driverId}`, lat: d.start_lat!, lng: d.start_lng!, tone: r.passengerIds.length ? tone : -1, shape: "home", text: "ر", title: `راننده: ${d.profile.full_name}` });
      r.passengerIds.forEach((id, k) => {
        const e = empById.get(id)!;
        markers.push({ id, lat: e.home_lat!, lng: e.home_lng!, tone, text: toFaDigits(k + 1), title: `${e.profile.full_name} — ${toFaDigits(r.times.stops[k] ?? "")}` });
      });
      if (r.passengerIds.length) {
        const coords = r.coords ?? routePoints(plan.problem, r.driverId, r.passengerIds).map((p) => [p.lat, p.lng] as [number, number]);
        lines.push({ id: r.driverId, coords, tone, dashed: !r.coords });
      }
    });
    plan.unassigned.forEach((id) => {
      const e = empById.get(id)!;
      markers.push({ id, lat: e.home_lat!, lng: e.home_lng!, tone: -1, text: "!", title: `بدون خودرو: ${e.profile.full_name}` });
    });
    return { markers, lines };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [plan, savedOfKind.map((m) => m.id).join(",")]);

  const usedRoutes = plan?.routes.filter((r) => r.passengerIds.length) ?? [];
  const totalKm = usedRoutes.reduce((s, r) => s + r.distance, 0) / 1000;
  const seated = usedRoutes.reduce((s, r) => s + r.passengerIds.length, 0);

  return (
    <div>
      <PageHeader title="چینش هوشمند سرویس‌ها" description="کارکنان با توجه به ظرفیت خودروها و نشانی منزل راننده و مسافران، طوری چیده می‌شوند که کمترین مسیر جاده‌ای طی شود." />

      <section className="rounded-3xl border bg-card p-4 shadow-soft sm:p-6">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
          <div className="space-y-3">
            <div className="text-sm font-bold">روز سرویس</div>
            <div className="flex gap-2 overflow-x-auto pb-1">
              {days.map((d, i) => (
                <button key={d} onClick={() => { setDate(d); setPlan(null); }} className={cn("shrink-0 rounded-2xl border px-3 py-2 text-sm transition", d === date ? "border-primary bg-accent font-bold text-accent-foreground" : "hover:bg-muted")}>
                  <div>{i === 0 ? "امروز" : i === 1 ? "فردا" : formatJalali(`${d}T12:00:00Z`, { weekday: "long" })}</div>
                  <div className="text-xs text-muted-foreground">{formatJalali(`${d}T12:00:00Z`, { month: "long", day: "numeric" })}</div>
                </button>
              ))}
            </div>
            <div className="flex gap-2">
              {([["morning", "رفت صبح", Sun], ["afternoon", "برگشت عصر", Moon]] as const).map(([k, l, I]) => (
                <button key={k} onClick={() => { setKind(k); setPlan(null); }} className={cn("inline-flex items-center gap-2 rounded-xl border px-4 py-2 text-sm transition", kind === k ? "border-primary bg-gradient-brand font-bold text-primary-foreground shadow-elegant" : "hover:bg-muted")}>
                  <I className="h-4 w-4" />{l}
                </button>
              ))}
              <span className="self-center text-xs text-muted-foreground">{kind === "morning" ? `رسیدن به محل کار: ${toFaDigits(anchor)}` : `حرکت از محل کار: ${toFaDigits(anchor)}`}</span>
            </div>
          </div>
          <Button variant="hero" size="xl" onClick={run} disabled={busy !== null} className="w-full lg:w-auto">
            {busy === "solve" ? <Loader2 className="animate-spin" /> : <Sparkles />} اجرای چینش هوشمند
          </Button>
        </div>

        <div className="mt-5 grid gap-3 sm:grid-cols-3">
          <Mini icon={Users} label="مسافران این نوبت" value={`${toFaDigits(activeRiders.length)} نفر`} />
          <Mini icon={Bus} label="خودروهای آماده" value={`${toFaDigits(activeFleet.length)} خودرو`} />
          <Mini icon={CheckCircle2} label="ظرفیت کل" value={`${toFaDigits(capacity)} صندلی`} warn={capacity < activeRiders.length} />
        </div>

        <label className="mt-3 flex items-center justify-between gap-3 rounded-2xl border bg-muted/40 px-4 py-3 text-sm">
          <span className="min-w-0">
            <span className="font-bold">سرویس مجزای بانوان</span>
            <span className="mt-0.5 block text-xs text-muted-foreground">
              {toFaDigits(womenCount)} خانم در این نوبت · {womenCount >= WOMEN_SEPARATE_THRESHOLD ? "به‌دلیل تعداد زیاد بانوان، به‌طور خودکار فعال شد" : `از ${toFaDigits(WOMEN_SEPARATE_THRESHOLD)} نفر به بالا خودکار فعال می‌شود`}
            </span>
          </span>
          <Switch dir="rtl" className="[&>span[data-state=checked]]:-translate-x-4" checked={separate} onCheckedChange={(v) => { setSeparateWomen(v); setPlan(null); }} aria-label="سرویس مجزای بانوان" />
        </label>

        <div className="mt-4 grid gap-3 lg:grid-cols-2">
          <PickList title="حاضرین (کسی را که امروز نمی‌آید بردارید)" items={riders.map((e) => ({ id: e.id, label: e.profile.full_name, sub: e.department ?? undefined }))} off={offEmployees} setOff={(s) => { setOffEmployees(s); setPlan(null); }} />
          <PickList title="خودروهای شرکت‌کننده" items={fleet.map((d) => ({ id: d.id, label: d.profile.full_name, sub: `${d.vehicle!.model} · ${toFaDigits(d.vehicle!.capacity)} نفر` }))} off={offDrivers} setOff={(s) => { setOffDrivers(s); setPlan(null); }} />
        </div>

        <RestrictionsPanel restrictions={restrictions} drivers={drivers} employees={employees} onChanged={() => setPlan(null)} />

        {ridersNoPoint.length || fleetBlocked.length ? (
          <div className="mt-4 space-y-2 text-sm">
            {ridersNoPoint.length ? (
              <Link to="/admin/employees" className="flex items-start gap-2 rounded-2xl border border-warning/40 bg-warning/10 px-4 py-3">
                <MapPinOff className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{toFaDigits(ridersNoPoint.length)} کارمند محل منزل روی نقشه ندارند و در چینش نیستند: {ridersNoPoint.map((e) => e.profile.full_name).join("، ")}</span>
              </Link>
            ) : null}
            {fleetBlocked.length ? (
              <Link to="/admin/drivers" className="flex items-start gap-2 rounded-2xl border border-warning/40 bg-warning/10 px-4 py-3">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{toFaDigits(fleetBlocked.length)} راننده خودروی فعال یا محل شروع روی نقشه ندارند: {fleetBlocked.map((d) => d.profile.full_name).join("، ")}</span>
              </Link>
            ) : null}
          </div>
        ) : null}
      </section>

      <div className="mt-6 grid gap-6 xl:grid-cols-[1.2fr_1fr]">
        <div className="xl:sticky xl:top-24 xl:self-start">
          <LeafletMap center={workplace} zoom={12} markers={mapData.markers} lines={mapData.lines} fitKey={`${fit}-${plan ? "p" : savedOfKind.length}-${date}-${kind}`} className="h-[55vh] min-h-80 xl:h-[70vh]" />
          {plan?.source === "estimate" ? <p className="mt-2 text-xs text-warning-foreground">مسیرها تقریبی هستند (سرویس جاده‌ای در دسترس نبود).</p> : null}
        </div>

        <div className="space-y-4">
          {plan ? (
            <>
              <div className="rounded-3xl bg-gradient-hero p-5 text-navy-foreground shadow-elegant">
                <div className="flex items-center gap-2 text-sm text-navy-foreground/70"><RouteIcon className="h-4 w-4" /> نتیجهٔ چینش — {plan.kind === "morning" ? "رفت صبح" : "برگشت عصر"}</div>
                <div className="mt-3 grid grid-cols-3 gap-3 text-center">
                  <div><div className="text-2xl font-black">{formatNumber(Math.round(totalKm * 10) / 10)}</div><div className="text-xs text-navy-foreground/70">کیلومتر کل</div></div>
                  <div><div className="text-2xl font-black">{toFaDigits(usedRoutes.length)}</div><div className="text-xs text-navy-foreground/70">خودروی درگیر</div></div>
                  <div><div className="text-2xl font-black">{toFaDigits(seated)}</div><div className="text-xs text-navy-foreground/70">مسافر سوار</div></div>
                </div>
                <Button variant="hero" size="lg" className="mt-4 w-full" onClick={() => void save()} disabled={busy !== null}>
                  {busy === "save" ? <Loader2 className="animate-spin" /> : <Save />} ذخیرهٔ تغییرات {settings?.sms_enabled && settings.sms_auto_send ? "+ پیامک" : ""}
                </Button>
                {savedOfKind.length ? <p className="mt-2 text-center text-xs text-navy-foreground/70">برنامهٔ قبلی همین روز و نوبت جایگزین می‌شود.</p> : null}
              </div>

              {plan.unassigned.length ? (
                <div className="rounded-3xl border border-destructive/40 bg-destructive/5 p-4">
                  <div className="flex items-center gap-2 font-bold text-destructive"><AlertTriangle className="h-4 w-4" /> {toFaDigits(plan.unassigned.length)} نفر جا نشدند (ظرفیت کافی نیست یا محدودیت همسفری مانع شد)</div>
                  <ul className="mt-2 space-y-2">
                    {plan.unassigned.map((id) => (
                      <li key={id} className="flex items-center justify-between gap-2 text-sm">
                        <span>{empById.get(id)?.profile.full_name}</span>
                        <MoveSelect plan={plan} driverById={driverById} passengerId={id} current={null} onMove={(to) => move(id, null, to)} />
                      </li>
                    ))}
                  </ul>
                </div>
              ) : null}

              {plan.routes.map((r, i) => {
                const d = driverById.get(r.driverId)!;
                const tone = routeTone(i);
                return (
                  <article key={r.driverId} className={cn("rounded-3xl border bg-card p-4 shadow-soft", !r.passengerIds.length && "opacity-60")}>
                    <div className="flex items-center gap-3">
                      <span className={cn("grid h-10 w-10 shrink-0 place-items-center rounded-2xl text-primary-foreground", `bg-route-${tone}`)}><Bus className="h-5 w-5" /></span>
                      <div className="min-w-0 flex-1">
                        <div className="truncate font-bold">{d.profile.full_name}</div>
                        <div className="truncate text-xs text-muted-foreground">{d.vehicle?.model} · {toFaDigits(d.vehicle?.plate_number)}</div>
                      </div>
                      <div className="text-left text-xs">
                        <div className="font-bold">{toFaDigits(r.passengerIds.length)}/{toFaDigits(d.vehicle?.capacity ?? 0)} نفر</div>
                        <div className="text-muted-foreground">{formatNumber(Math.round(r.distance / 100) / 10)} کیلومتر · {toFaDigits(Math.round(r.duration / 60))} دقیقه</div>
                      </div>
                    </div>
                    {r.passengerIds.length ? (
                      <ol className="mt-3 space-y-1.5 text-sm">
                        <li className="flex items-center gap-2 text-xs text-muted-foreground">
                          <span className="w-12 font-bold text-foreground">{toFaDigits(r.times.start)}</span>
                          {plan.kind === "morning" ? `حرکت از منزل راننده` : `حرکت از ${settings?.workplace_name ?? "محل کار"}`}
                        </li>
                        {r.passengerIds.map((id, k) => (
                          <li key={id} className="flex items-center gap-2 rounded-xl bg-muted/60 px-2 py-1.5">
                            <span className="w-12 shrink-0 font-bold">{toFaDigits(r.times.stops[k] ?? "")}</span>
                            <span className={cn("grid h-6 w-6 shrink-0 place-items-center rounded-full text-[11px] font-bold text-primary-foreground", `bg-route-${tone}`)}>{toFaDigits(k + 1)}</span>
                            <span className="min-w-0 flex-1 truncate">{empById.get(id)?.profile.full_name}</span>
                            <MoveSelect plan={plan} driverById={driverById} passengerId={id} current={r.driverId} onMove={(to) => move(id, r.driverId, to)} />
                          </li>
                        ))}
                        <li className="flex items-center gap-2 text-xs text-muted-foreground">
                          <span className="w-12 font-bold text-foreground">{toFaDigits(r.times.end)}</span>
                          {plan.kind === "morning" ? `رسیدن به ${settings?.workplace_name ?? "محل کار"}` : "رسیدن راننده به منزل"}
                        </li>
                      </ol>
                    ) : (
                      <p className="mt-2 text-xs text-muted-foreground">در این چینش لازم نیست؛ مسیر کوتاه‌تر بدون این خودرو به دست آمد.</p>
                    )}
                  </article>
                );
              })}
            </>
          ) : savedOfKind.length ? (
            <>
              <div className="flex items-center gap-2 rounded-2xl bg-success/10 px-4 py-3 text-sm font-bold text-success"><CheckCircle2 className="h-4 w-4" /> برنامهٔ این روز و نوبت قبلاً منتشر شده است</div>
              {savedOfKind.map((m, i) => <MissionCard key={m.id} mission={m} index={i} />)}
            </>
          ) : (
            <div className="rounded-3xl border border-dashed bg-card p-8 text-center">
              <Sparkles className="mx-auto h-8 w-8 text-primary" />
              <h3 className="mt-3 font-bold">هنوز چینشی برای این روز انجام نشده</h3>
              <p className="mt-2 text-sm leading-7 text-muted-foreground">با زدن «اجرای چینش هوشمند»، فاصلهٔ واقعی جاده‌ای بین منزل رانندگان، منزل کارکنان و محل کار از نقشه محاسبه می‌شود و هر مسافر به خودرویی سپرده می‌شود که مجموع مسیر کمترین شود.</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function MoveSelect({ plan, driverById, passengerId, current, onMove }: { plan: Plan; driverById: Map<string, DriverWithRefs>; passengerId: string; current: string | null; onMove: (to: string | null) => void }) {
  return (
    <Select value={current ?? "none"} onValueChange={(v) => onMove(v === "none" ? null : v)}>
      <SelectTrigger className="h-7 w-auto gap-1 border-0 bg-transparent px-1 text-xs text-muted-foreground shadow-none" aria-label="انتقال به خودروی دیگر">
        <SelectValue placeholder="انتقال" />
      </SelectTrigger>
      <SelectContent dir="rtl">
        {current ? <SelectItem value="none">حذف از این خودرو</SelectItem> : <SelectItem value="none">بدون خودرو</SelectItem>}
        {plan.routes.map((r) => {
          const d = driverById.get(r.driverId)!;
          const full = r.passengerIds.length >= (d.vehicle?.capacity ?? 0) && r.driverId !== current;
          const blocked = r.driverId !== current && isForbidden(plan.problem, r.driverId, passengerId);
          return (
            <SelectItem key={r.driverId} value={r.driverId} disabled={full || blocked}>
              {r.driverId === current ? "همین خودرو" : `به ${d.profile.full_name}`} ({toFaDigits(r.passengerIds.length)}/{toFaDigits(d.vehicle?.capacity ?? 0)}){blocked ? " — محدودیت همسفری" : ""}
            </SelectItem>
          );
        })}
      </SelectContent>
    </Select>
  );
}

function Mini({ icon: Icon, label, value, warn }: { icon: typeof Users; label: string; value: string; warn?: boolean }) {
  return (
    <div className={cn("flex items-center gap-3 rounded-2xl bg-muted/60 p-3", warn && "bg-destructive/10")}>
      <Icon className={cn("h-5 w-5 text-primary", warn && "text-destructive")} />
      <div>
        <div className="text-xs text-muted-foreground">{label}</div>
        <div className="font-bold">{value}{warn ? " — کمتر از مسافران" : ""}</div>
      </div>
    </div>
  );
}

function PickList({ title, items, off, setOff }: { title: string; items: { id: string; label: string; sub?: string | undefined }[]; off: Set<string>; setOff: (s: Set<string>) => void }) {
  const on = items.length - items.filter((i) => off.has(i.id)).length;
  return (
    <Collapsible className="rounded-2xl border">
      <CollapsibleTrigger className="group flex w-full items-center justify-between gap-2 px-4 py-3 text-sm">
        <span className="font-bold">{title}</span>
        <span className="flex items-center gap-2 text-muted-foreground">{toFaDigits(on)} از {toFaDigits(items.length)}<ChevronDown className="h-4 w-4 transition group-data-[state=open]:rotate-180" /></span>
      </CollapsibleTrigger>
      <CollapsibleContent>
        <div className="flex gap-3 border-t px-4 py-2 text-xs">
          <button className="text-primary" onClick={() => setOff(new Set())}>انتخاب همه</button>
          <button className="text-muted-foreground" onClick={() => setOff(new Set(items.map((i) => i.id)))}>برداشتن همه</button>
        </div>
        <ul className="grid max-h-64 gap-1 overflow-y-auto px-2 pb-2 sm:grid-cols-2">
          {items.map((i) => (
            <li key={i.id}>
              <label className="flex cursor-pointer items-center gap-2 rounded-xl px-2 py-1.5 text-sm hover:bg-muted">
                <Checkbox
                  checked={!off.has(i.id)}
                  onCheckedChange={(v) => {
                    const n = new Set(off);
                    if (v === true) n.delete(i.id);
                    else n.add(i.id);
                    setOff(n);
                  }}
                />
                <span className="min-w-0">
                  <span className="block truncate">{i.label}</span>
                  {i.sub ? <span className="block truncate text-xs text-muted-foreground">{i.sub}</span> : null}
                </span>
              </label>
            </li>
          ))}
          {!items.length ? <li className="px-2 py-3 text-xs text-muted-foreground">موردی آماده نیست.</li> : null}
        </ul>
      </CollapsibleContent>
    </Collapsible>
  );
}
