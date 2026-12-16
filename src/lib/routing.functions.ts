// Road distances, road shapes and place search from OpenStreetMap data (OSRM + Nominatim).
// Admin-only: every call is bounded so the free public services are not abused.
import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { assertAdmin } from "@/lib/admin-check";
import { haversine } from "@/lib/geo";

const OSRM = "https://router.project-osrm.org";
const UA = "BarsooTransport/1.0 (employee transport planner)";
const point = z.object({ lat: z.number().min(-90).max(90), lng: z.number().min(-180).max(180) });
type Pt = z.infer<typeof point>;

const coord = (p: Pt) => `${p.lng.toFixed(6)},${p.lat.toFixed(6)}`;

async function osrmJson(url: string) {
  const res = await fetch(url, { headers: { "User-Agent": UA }, signal: AbortSignal.timeout(20_000) });
  if (!res.ok) throw new Error(`OSRM ${res.status}: ${(await res.text()).slice(0, 200)}`);
  const json = (await res.json()) as { code?: string; message?: string };
  if (json.code !== "Ok") throw new Error(`OSRM: ${json.message ?? json.code}`);
  return json as Record<string, unknown>;
}

/** Fallback when the road service is unreachable: straight line × 1.4, at 40 km/h. */
function approx(a: Pt, b: Pt) {
  const d = haversine(a, b) * 1.4;
  return { d, t: d / (40_000 / 3600) };
}

export const getTravelMatrix = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => z.object({ points: z.array(point).min(2).max(160) }).parse(input))
  .handler(async ({ data, context }) => {
    await assertAdmin(context.supabase, context.userId);
    const pts = data.points;
    const n = pts.length;
    const distances: number[][] = Array.from({ length: n }, () => Array<number>(n).fill(0));
    const durations: number[][] = Array.from({ length: n }, () => Array<number>(n).fill(0));
    let approximateCells = 0;
    const B = 50;
    try {
      for (let s0 = 0; s0 < n; s0 += B) {
        for (let d0 = 0; d0 < n; d0 += B) {
          const src = Array.from({ length: Math.min(B, n - s0) }, (_, i) => s0 + i);
          const dst = Array.from({ length: Math.min(B, n - d0) }, (_, i) => d0 + i);
          const same = s0 === d0;
          const coords = same ? src : src.concat(dst);
          const url =
            `${OSRM}/table/v1/driving/${coords.map((i) => coord(pts[i]!)).join(";")}?annotations=distance,duration` +
            (same ? "" : `&sources=${src.map((_, i) => i).join(";")}&destinations=${dst.map((_, i) => src.length + i).join(";")}`);
          const json = (await osrmJson(url)) as { distances: (number | null)[][]; durations: (number | null)[][] };
          src.forEach((si, a) =>
            dst.forEach((di, b) => {
              const dv = json.distances[a]?.[b];
              const tv = json.durations[a]?.[b];
              if (dv == null || tv == null) {
                const f = approx(pts[si]!, pts[di]!);
                distances[si]![di] = f.d;
                durations[si]![di] = f.t;
                if (si !== di) approximateCells++;
              } else {
                distances[si]![di] = dv;
                durations[si]![di] = tv;
              }
            }),
          );
        }
      }
      return { distances, durations, source: "road" as const, approximateCells };
    } catch (err) {
      console.error("Road matrix failed, using straight-line estimate:", err);
      for (let i = 0; i < n; i++)
        for (let j = 0; j < n; j++) {
          const f = approx(pts[i]!, pts[j]!);
          distances[i]![j] = i === j ? 0 : f.d;
          durations[i]![j] = i === j ? 0 : f.t;
        }
      return { distances, durations, source: "estimate" as const, approximateCells: n * n - n };
    }
  });

export const getRouteShapes = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => z.object({ routes: z.array(z.array(point).min(2).max(60)).min(1).max(40) }).parse(input))
  .handler(async ({ data, context }) => {
    await assertAdmin(context.supabase, context.userId);
    const out: ({ coords: [number, number][]; distance: number; duration: number; legs: { distance: number; duration: number }[] } | null)[] = [];
    for (const r of data.routes) {
      try {
        const json = (await osrmJson(`${OSRM}/route/v1/driving/${r.map(coord).join(";")}?overview=full&geometries=geojson&steps=false`)) as {
          routes: { distance: number; duration: number; geometry: { coordinates: [number, number][] }; legs: { distance: number; duration: number }[] }[];
        };
        const best = json.routes[0]!;
        out.push({
          coords: best.geometry.coordinates.map(([lng, lat]) => [Math.round(lat * 1e5) / 1e5, Math.round(lng * 1e5) / 1e5]),
          distance: best.distance,
          duration: best.duration,
          legs: best.legs.map((l) => ({ distance: l.distance, duration: l.duration })),
        });
      } catch (err) {
        console.error("Route shape failed:", err);
        out.push(null);
      }
    }
    return out;
  });

export const searchPlaces = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => z.object({ q: z.string().trim().min(2).max(200) }).parse(input))
  .handler(async ({ data, context }) => {
    await assertAdmin(context.supabase, context.userId);
    const url =
      `https://nominatim.openstreetmap.org/search?format=jsonv2&limit=6&countrycodes=ir&accept-language=fa` +
      `&viewbox=54.0,32.2,59.6,26.4&q=${encodeURIComponent(data.q)}`;
    const res = await fetch(url, { headers: { "User-Agent": UA }, signal: AbortSignal.timeout(15_000) });
    if (!res.ok) throw new Error(`جستجوی نشانی ناموفق بود (${res.status})`);
    const rows = (await res.json()) as { display_name: string; lat: string; lon: string }[];
    return rows.map((r) => ({ label: r.display_name, lat: Number(r.lat), lng: Number(r.lon) }));
  });
