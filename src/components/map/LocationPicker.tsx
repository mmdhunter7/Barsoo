import { useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { Crosshair, Loader2, MapPin, Search } from "lucide-react";
import { toast } from "sonner";
import { LeafletMap } from "@/components/map/LeafletMap";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { searchPlaces } from "@/lib/routing.functions";
import { readError } from "@/lib/errors";
import { toFaDigits } from "@/lib/fa";

type P = { lat: number; lng: number };

/** Pick an exact location: search an address, tap the map, or use the phone's GPS. */
export function LocationPicker({ value, onChange, fallbackCenter }: { value: P | null; onChange: (p: P) => void; fallbackCenter: P }) {
  const [q, setQ] = useState("");
  const [busy, setBusy] = useState(false);
  const [results, setResults] = useState<{ label: string; lat: number; lng: number }[]>([]);
  const [fit, setFit] = useState(0);
  const search = useServerFn(searchPlaces);

  async function run() {
    if (q.trim().length < 2) return;
    setBusy(true);
    try {
      const r = await search({ data: { q } });
      setResults(r);
      if (!r.length) toast.message("نشانی پیدا نشد؛ روی نقشه بزنید تا محل دقیق ثبت شود.");
    } catch (err) {
      toast.error(readError(err));
    } finally {
      setBusy(false);
    }
  }

  function gps() {
    if (!navigator.geolocation) return void toast.error("مرورگر شما موقعیت‌یابی ندارد");
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        onChange({ lat: pos.coords.latitude, lng: pos.coords.longitude });
        setFit((f) => f + 1);
      },
      () => toast.error("دسترسی به موقعیت داده نشد"),
      { enableHighAccuracy: true, timeout: 15_000 },
    );
  }

  return (
    <div className="space-y-2">
      <div className="flex gap-2">
        <div className="relative flex-1">
          <Search className="absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                void run();
              }
            }}
            placeholder="جستجوی نشانی، محله یا خیابان…"
            className="pr-10"
          />
        </div>
        <Button type="button" variant="soft" onClick={run} disabled={busy}>{busy ? <Loader2 className="animate-spin" /> : <Search />} جستجو</Button>
        <Button type="button" variant="outline" size="icon" onClick={gps} aria-label="موقعیت فعلی من" title="موقعیت فعلی من"><Crosshair /></Button>
      </div>
      {results.length ? (
        <ul className="max-h-40 overflow-y-auto rounded-xl border bg-card text-sm">
          {results.map((r, i) => (
            <li key={i}>
              <button
                type="button"
                className="flex w-full items-start gap-2 px-3 py-2 text-right hover:bg-accent"
                onClick={() => {
                  onChange({ lat: r.lat, lng: r.lng });
                  setResults([]);
                  setFit((f) => f + 1);
                }}
              >
                <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
                <span className="line-clamp-2">{r.label}</span>
              </button>
            </li>
          ))}
        </ul>
      ) : null}
      <LeafletMap
        center={value ?? fallbackCenter}
        zoom={value ? 16 : 13}
        markers={value ? [{ id: "picked", lat: value.lat, lng: value.lng, tone: 1, text: "" }] : []}
        onPick={(p) => onChange(p)}
        fitKey={fit}
        className="h-64"
      />
      <p className="text-xs text-muted-foreground">
        {value ? `مختصات: ${toFaDigits(value.lat.toFixed(6))}، ${toFaDigits(value.lng.toFixed(6))}` : "روی نقشه بزنید تا محل دقیق ثبت شود."} برای دقت مسیریابی، پین را دقیقاً جلوی درِ منزل بگذارید.
      </p>
    </div>
  );
}
