import { useMemo, useState } from "react";
import { Bus, Clock, ExternalLink, Flag, MapPinned, Navigation, Phone, Route as RouteIcon, UserRound } from "lucide-react";
import { LeafletMap, routeTone, type MapLine, type MapMarker } from "@/components/map/LeafletMap";
import { Button } from "@/components/ui/button";
import { formatJalali, formatNumber, toFaDigits } from "@/lib/fa";
import { googleMapsRouteUrl, type LatLng } from "@/lib/geo";
import { MISSION_KIND_LABEL, type MissionKind } from "@/lib/sms";
import type { MissionWithStops } from "@/lib/queries";
import { cn } from "@/lib/utils";

export function missionPoints(m: MissionWithStops): LatLng[] {
  const pts: LatLng[] = [];
  if (m.origin_lat != null && m.origin_lng != null) pts.push({ lat: m.origin_lat, lng: m.origin_lng });
  for (const s of m.stops) if (s.lat != null && s.lng != null) pts.push({ lat: s.lat, lng: s.lng });
  if (m.destination_lat != null && m.destination_lng != null) pts.push({ lat: m.destination_lat, lng: m.destination_lng });
  return pts;
}

export function missionsToMap(missions: MissionWithStops[], highlightEmployeeId?: string) {
  const markers: MapMarker[] = [];
  const lines: MapLine[] = [];
  missions.forEach((m, i) => {
    const tone = routeTone(i);
    const geom = Array.isArray(m.route_geometry) ? (m.route_geometry as [number, number][]) : null;
    const pts = missionPoints(m);
    if (geom && geom.length > 1) lines.push({ id: m.id, coords: geom, tone });
    else if (pts.length > 1) lines.push({ id: m.id, coords: pts.map((p) => [p.lat, p.lng]), tone, dashed: true });
    if (m.origin_lat != null && m.origin_lng != null)
      markers.push({ id: `${m.id}-o`, lat: m.origin_lat, lng: m.origin_lng, tone: m.kind === "afternoon" ? 0 : tone, shape: m.kind === "afternoon" ? "depot" : "home", text: m.kind === "afternoon" ? "" : "ر", title: `مبدا: ${m.origin_label}` });
    if (m.destination_lat != null && m.destination_lng != null)
      markers.push({ id: `${m.id}-d`, lat: m.destination_lat, lng: m.destination_lng, tone: m.kind === "morning" ? 0 : tone, shape: m.kind === "morning" ? "depot" : "home", text: m.kind === "morning" ? "" : "ر", title: `مقصد: ${m.destination_label}` });
    m.stops.forEach((s) => {
      if (s.lat == null || s.lng == null) return;
      markers.push({ id: s.id, lat: s.lat, lng: s.lng, tone: highlightEmployeeId && s.employee_id !== highlightEmployeeId ? -1 : tone, text: toFaDigits(s.seq), title: `${toFaDigits(s.seq)}. ${s.passenger_name}${s.eta ? ` — ${toFaDigits(s.eta.slice(0, 5))}` : ""}` });
    });
  });
  return { markers, lines };
}

export function MissionCard({ mission: m, index = 0, showMap = false, highlightEmployeeId, actions }: { mission: MissionWithStops; index?: number; showMap?: boolean; highlightEmployeeId?: string; actions?: React.ReactNode }) {
  const [open, setOpen] = useState(showMap);
  const map = useMemo(() => missionsToMap([m], highlightEmployeeId), [m, highlightEmployeeId]);
  const pts = missionPoints(m);
  const center = pts[0] ?? { lat: 29.9275, lng: 56.5722 };
  const tone = routeTone(index);
  return (
    <article className="overflow-hidden rounded-3xl border bg-card shadow-soft">
      <div className="flex flex-wrap items-start justify-between gap-3 border-b p-5">
        <div className="flex min-w-0 items-center gap-3">
          <span className={cn("grid h-11 w-11 shrink-0 place-items-center rounded-2xl text-primary-foreground", `bg-route-${tone}`)}><Bus className="h-5 w-5" /></span>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-bold">{MISSION_KIND_LABEL[m.kind as MissionKind] ?? "ماموریت"}</span>
              <span className="text-xs text-muted-foreground">{formatJalali(`${m.mission_date}T12:00:00Z`, { weekday: "long", month: "long", day: "numeric" })}</span>
              {m.sms_sent_at ? <span className="rounded-full bg-success/15 px-2 py-0.5 text-[11px] font-bold text-success">پیامک ثبت شد</span> : null}
            </div>
            <div className="mt-1 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-muted-foreground">
              <span className="inline-flex items-center gap-1"><UserRound className="h-4 w-4" />{m.driver_name}</span>
              {m.vehicle_label ? <span className="inline-flex items-center gap-1"><Bus className="h-4 w-4" />{toFaDigits(m.vehicle_label)}</span> : null}
              {m.driver_phone ? <a href={`tel:${m.driver_phone}`} className="inline-flex items-center gap-1 text-primary"><Phone className="h-4 w-4" />{toFaDigits(m.driver_phone)}</a> : null}
            </div>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">{actions}</div>
      </div>
      <div className="grid gap-3 p-5 sm:grid-cols-3">
        <Info icon={Clock} label="ساعت حرکت" value={toFaDigits(m.departure_time.slice(0, 5))} sub={m.arrival_time ? `رسیدن حدود ${toFaDigits(m.arrival_time.slice(0, 5))}` : undefined} />
        <Info icon={RouteIcon} label="مسافت" value={m.distance_km != null ? `${formatNumber(Number(m.distance_km))} کیلومتر` : "—"} sub={m.duration_min != null ? `حدود ${toFaDigits(m.duration_min)} دقیقه` : undefined} />
        <Info icon={Flag} label="مبدا ← مقصد" value={`${m.origin_label} ← ${m.destination_label}`} />
      </div>
      {m.stops.length ? (
        <ol className="space-y-2 px-5 pb-5">
          {m.stops.map((s) => (
            <li key={s.id} className={cn("flex items-center gap-3 rounded-2xl px-3 py-2 text-sm", highlightEmployeeId && s.employee_id === highlightEmployeeId ? "bg-accent font-bold" : "bg-muted/60")}>
              <span className={cn("grid h-7 w-7 shrink-0 place-items-center rounded-full text-xs font-bold text-primary-foreground", `bg-route-${tone}`)}>{toFaDigits(s.seq)}</span>
              <span className="min-w-0 flex-1">
                <span className="block truncate">{s.passenger_name}</span>
                {s.address ? <span className="block truncate text-xs font-normal text-muted-foreground">{s.address}</span> : null}
              </span>
              {s.eta ? <span className="shrink-0 font-bold">{toFaDigits(s.eta.slice(0, 5))}</span> : null}
              {s.passenger_phone && !highlightEmployeeId ? <a href={`tel:${s.passenger_phone}`} aria-label="تماس" className="text-primary"><Phone className="h-4 w-4" /></a> : null}
            </li>
          ))}
        </ol>
      ) : m.notes ? <p className="px-5 pb-5 text-sm text-muted-foreground">{m.notes}</p> : null}
      {pts.length ? (
        <div className="border-t p-4">
          <div className="flex flex-wrap gap-2">
            <Button variant="soft" size="sm" onClick={() => setOpen((o) => !o)}><MapPinned /> {open ? "بستن نقشه" : "نمایش روی نقشه"}</Button>
            {pts.length > 1 ? (
              <Button asChild variant="outline" size="sm">
                <a href={googleMapsRouteUrl(pts)} target="_blank" rel="noopener noreferrer"><Navigation /> مسیریابی در گوگل‌مپ <ExternalLink /></a>
              </Button>
            ) : null}
          </div>
          {open ? <LeafletMap center={center} markers={map.markers} lines={map.lines} fitKey={`${m.id}-${open}`} className="mt-3 h-72" /> : null}
        </div>
      ) : null}
    </article>
  );
}

function Info({ icon: Icon, label, value, sub }: { icon: typeof Clock; label: string; value: string; sub?: string | undefined }) {
  return (
    <div className="rounded-2xl bg-muted/60 p-3">
      <div className="flex items-center gap-1.5 text-xs text-muted-foreground"><Icon className="h-3.5 w-3.5" />{label}</div>
      <div className="mt-1 text-sm font-bold leading-6">{value}</div>
      {sub ? <div className="text-xs text-muted-foreground">{sub}</div> : null}
    </div>
  );
}
