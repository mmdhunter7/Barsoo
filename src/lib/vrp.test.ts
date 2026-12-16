import { describe, expect, it } from "vitest";
import { solveVrp, type VrpProblem } from "@/lib/vrp";
import { stopTimes } from "@/lib/time";

// Points on a line (km): workplace at 0, driver A home at 10, driver B home at -10.
// Passengers at 9, 8, 7 (near A) and -9, -8 (near B).
function lineProblem(capA: number, capB: number): VrpProblem {
  const xs = [0, 10, -10, 9, 8, 7, -9, -8];
  const matrix = xs.map((a) => xs.map((b) => Math.abs(a - b) * 1000));
  return {
    matrix,
    depot: 0,
    direction: "to_work",
    vehicles: [
      { id: "A", node: 1, capacity: capA },
      { id: "B", node: 2, capacity: capB },
    ],
    passengers: [
      { id: "p9", node: 3 },
      { id: "p8", node: 4 },
      { id: "p7", node: 5 },
      { id: "m9", node: 6 },
      { id: "m8", node: 7 },
    ],
  };
}

describe("smart assignment (چینش)", () => {
  it("gives each passenger to the nearby driver for the shortest total distance", () => {
    const s = solveVrp(lineProblem(4, 4));
    const a = s.routes.find((r) => r.vehicleId === "A")!;
    const b = s.routes.find((r) => r.vehicleId === "B")!;
    expect(a.passengerIds).toEqual(["p9", "p8", "p7"]);
    expect(b.passengerIds).toEqual(["m9", "m8"]);
    expect(s.totalCost).toBe(20_000);
    expect(s.unassigned).toEqual([]);
  });

  it("never puts more passengers in a vehicle than its capacity", () => {
    const s = solveVrp(lineProblem(2, 4));
    expect(s.routes.find((r) => r.vehicleId === "A")!.passengerIds).toHaveLength(2);
    expect(s.routes.find((r) => r.vehicleId === "B")!.passengerIds).toHaveLength(3);
    expect(s.unassigned).toEqual([]);
  });

  it("reports passengers who do not fit when total capacity is too small", () => {
    const s = solveVrp(lineProblem(2, 1));
    expect(s.unassigned).toHaveLength(2);
    for (const r of s.routes) expect(r.passengerIds.length).toBeLessThanOrEqual(r.vehicleId === "A" ? 2 : 1);
  });

  it("never seats a passenger with a driver they are restricted from, even when that driver is nearest", () => {
    const forbidden: [string, string][] = [["A", "p9"], ["A", "p8"], ["B", "m9"]];
    const s = solveVrp({ ...lineProblem(4, 4), forbidden });
    const a = s.routes.find((r) => r.vehicleId === "A")!;
    const b = s.routes.find((r) => r.vehicleId === "B")!;
    expect(a.passengerIds).not.toContain("p9");
    expect(a.passengerIds).not.toContain("p8");
    expect(b.passengerIds).not.toContain("m9");
    expect([...a.passengerIds, ...b.passengerIds].sort()).toEqual(["m8", "m9", "p7", "p8", "p9"]);
    expect(s.unassigned).toEqual([]);
  });

  it("leaves a passenger without a vehicle when every driver is restricted for them", () => {
    const s = solveVrp({ ...lineProblem(4, 4), forbidden: [["A", "p7"], ["B", "p7"]] });
    expect(s.unassigned).toEqual(["p7"]);
  });

  it("afternoon routes start at the workplace and end at the driver's home", () => {
    const s = solveVrp({ ...lineProblem(4, 4), direction: "from_work" });
    expect(s.routes.find((r) => r.vehicleId === "A")!.passengerIds).toEqual(["p7", "p8", "p9"]);
  });
});

describe("pickup times", () => {
  it("morning: works back from the arrival time at work (1 min per stop)", () => {
    // home → s1 10min → s2 5min → work 15min ; total 30 + 2 stops = 32
    const t = stopTimes({ kind: "morning", anchor: "07:00", legSeconds: [600, 300, 900] });
    expect(t).toEqual({ start: "06:28", stops: ["06:38", "06:44"], end: "07:00" });
  });
  it("afternoon: counts forward from the departure time", () => {
    const t = stopTimes({ kind: "afternoon", anchor: "16:00", legSeconds: [600, 300, 900] });
    expect(t.stops).toEqual(["16:10", "16:16"]);
  });
});

describe("separate women's service", () => {
  it("never puts women and men in the same vehicle when separation is on", () => {
    const base = lineProblem(4, 4);
    const p: VrpProblem = {
      ...base,
      separateGroups: true,
      passengers: base.passengers.map((x) => ({ ...x, group: x.id === "p8" ? "female" : "male" })),
    };
    const s = solveVrp(p);
    const groupOf = new Map(p.passengers.map((x) => [x.id, x.group]));
    for (const r of s.routes) expect(new Set(r.passengerIds.map((id) => groupOf.get(id))).size).toBeLessThanOrEqual(1);
  });
});
