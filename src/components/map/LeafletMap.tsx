// OpenStreetMap map (Leaflet). Leaflet touches `window`, so it is loaded only in the browser.
import { useEffect, useRef, useState } from "react";
import type * as Leaflet from "leaflet";
import "leaflet/dist/leaflet.css";
import { cn } from "@/lib/utils";

export type MapMarker = {
  id: string;
  lat: number;
  lng: number;
  /** text inside the pin (e.g. stop number) */
  text?: string;
  title?: string;
  /** route colour slot 1..8; 0 = workplace, -1 = neutral pin */
  tone?: number;
  shape?: "pin" | "home" | "depot";
};
export type MapLine = { id: string; coords: [number, number][]; tone: number; dashed?: boolean };

export function routeTone(i: number) {
  return (i % 8) + 1;
}

export function LeafletMap(props: {
  center: { lat: number; lng: number };
  zoom?: number;
  markers?: MapMarker[];
  lines?: MapLine[];
  onPick?: (p: { lat: number; lng: number }) => void;
  /** change this value to re-fit the view to all markers and lines */
  fitKey?: string | number;
  className?: string;
}) {
  const { center, zoom = 13, markers = [], lines = [], onPick, fitKey, className } = props;
  const el = useRef<HTMLDivElement>(null);
  const mapRef = useRef<Leaflet.Map | null>(null);
  const LRef = useRef<typeof Leaflet | null>(null);
  const layerRef = useRef<Leaflet.LayerGroup | null>(null);
  const pickRef = useRef(onPick);
  const [ready, setReady] = useState(false);
  pickRef.current = onPick;

  useEffect(() => {
    let cancelled = false;
    let ro: ResizeObserver | null = null;
    void import("leaflet").then((mod) => {
      if (cancelled || !el.current) return;
      const L = (mod as unknown as { default?: typeof Leaflet }).default ?? (mod as unknown as typeof Leaflet);
      LRef.current = L;
      const map = L.map(el.current, { zoomControl: true, attributionControl: true }).setView([center.lat, center.lng], zoom);
      L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
        maxZoom: 19,
        attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
      }).addTo(map);
      layerRef.current = L.layerGroup().addTo(map);
      map.on("click", (e: Leaflet.LeafletMouseEvent) => pickRef.current?.({ lat: e.latlng.lat, lng: e.latlng.lng }));
      mapRef.current = map;
      ro = new ResizeObserver(() => map.invalidateSize());
      ro.observe(el.current);
      setReady(true);
    });
    return () => {
      cancelled = true;
      ro?.disconnect();
      mapRef.current?.remove();
      mapRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // draw
  useEffect(() => {
    const L = LRef.current;
    const layer = layerRef.current;
    if (!ready || !L || !layer) return;
    layer.clearLayers();
    for (const ln of lines) {
      if (ln.coords.length < 2) continue;
      L.polyline(ln.coords, { className: cn("route-line", `route-c${ln.tone}`, ln.dashed && "route-dashed"), weight: 5, opacity: 0.9 }).addTo(layer);
    }
    for (const m of markers) {
      const tone = m.tone ?? -1;
      const shape = m.shape ?? "pin";
      const html = `<div class="map-pin map-pin-${shape} ${tone > 0 ? `pin-c${tone}` : tone === 0 ? "pin-depot" : "pin-neutral"}"><span>${m.text ?? ""}</span></div>`;
      const icon = L.divIcon({ html, className: "map-pin-wrap", iconSize: [30, 30], iconAnchor: [15, 30] });
      const mk = L.marker([m.lat, m.lng], { icon, title: m.title });
      if (m.title) mk.bindTooltip(m.title, { direction: "top", offset: [0, -28] });
      mk.addTo(layer);
    }
  }, [ready, markers, lines]);

  // fit
  useEffect(() => {
    const L = LRef.current;
    const map = mapRef.current;
    if (!ready || !L || !map) return;
    const pts: [number, number][] = [...markers.map((m) => [m.lat, m.lng] as [number, number]), ...lines.flatMap((l) => l.coords)];
    if (pts.length === 0) return;
    if (pts.length === 1) map.setView(pts[0]!, Math.max(map.getZoom(), 15));
    else map.fitBounds(L.latLngBounds(pts), { padding: [30, 30], maxZoom: 16 });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready, fitKey]);

  return <div ref={el} dir="ltr" className={cn("relative z-0 h-80 w-full overflow-hidden rounded-2xl border bg-muted", className)} />;
}
