// Clock helpers for "HH:MM" strings and Iran-local calendar days.

export function toMinutes(hhmm: string): number {
  const [h, m] = hhmm.slice(0, 5).split(":").map(Number);
  return (h ?? 0) * 60 + (m ?? 0);
}

export function fromMinutes(total: number): string {
  const t = ((Math.round(total) % 1440) + 1440) % 1440;
  return `${String(Math.floor(t / 60)).padStart(2, "0")}:${String(t % 60).padStart(2, "0")}`;
}

export function addMinutes(hhmm: string, delta: number): string {
  return fromMinutes(toMinutes(hhmm) + delta);
}

/** Today's date in Iran as YYYY-MM-DD. */
export function iranToday(offsetDays = 0): string {
  const d = new Date(Date.now() + offsetDays * 86_400_000);
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Tehran", year: "numeric", month: "2-digit", day: "2-digit" }).format(d);
}

/** Pickup clock times. Morning: work backward from the arrival time. Afternoon: forward from departure. */
export function stopTimes(opts: {
  kind: "morning" | "afternoon";
  anchor: string; // morning: arrival at work; afternoon: departure from work
  legSeconds: number[]; // legs between consecutive points of the route, start → … → end
  dwellMinutes?: number;
}): { start: string; stops: string[]; end: string } {
  const dwell = opts.dwellMinutes ?? 1;
  const legs = opts.legSeconds.map((s) => s / 60);
  const stopCount = Math.max(0, legs.length - 1);
  const total = legs.reduce((a, b) => a + b, 0) + stopCount * dwell;
  const start = opts.kind === "morning" ? toMinutes(opts.anchor) - total : toMinutes(opts.anchor);
  const stops: string[] = [];
  let t = start;
  for (let i = 0; i < stopCount; i++) {
    t += legs[i]!;
    stops.push(fromMinutes(t));
    t += dwell;
  }
  return { start: fromMinutes(start), stops, end: fromMinutes(start + total) };
}
