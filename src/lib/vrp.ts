// Capacity-aware vehicle routing: each driver starts at home, picks up passengers and ends at
// the workplace (morning), or the reverse (afternoon). Goal: the smallest total road distance.
// Pure and synchronous so it runs in the browser and in tests.

export type Direction = "to_work" | "from_work";
export type VrpVehicle = { id: string; node: number; capacity: number };
export type VrpPassenger = { id: string; node: number; group?: string };
export type VrpProblem = {
  /** cost[i][j] = road distance (meters) from node i to node j */
  matrix: number[][];
  depot: number;
  vehicles: VrpVehicle[];
  passengers: VrpPassenger[];
  direction: Direction;
  /** Co-travel restrictions: [vehicleId, passengerId] pairs that must never share a route. */
  forbidden?: [string, string][];
  /** When true, passengers of different `group`s (e.g. women / men) never share a vehicle. */
  separateGroups?: boolean;
};
export type VrpRoute = { vehicleId: string; passengerIds: string[]; cost: number };
export type VrpSolution = { routes: VrpRoute[]; unassigned: string[]; totalCost: number };

type Ctx = { m: number[][]; depot: number; dir: Direction; ban?: Set<string>; grp?: Map<number, string> };

/** True when adding `node` to `seq` (ignoring index `skip`) would mix passenger groups. */
function mixes(ctx: Ctx, seq: number[], node: number, skip = -1): boolean {
  if (!ctx.grp) return false;
  const g = ctx.grp.get(node);
  return seq.some((n, i) => i !== skip && ctx.grp!.get(n) !== g);
}

const banKey = (vehicleId: string, node: number) => `${vehicleId}|${node}`;
const banned = (ctx: Ctx, v: VrpVehicle, node: number) => ctx.ban?.has(banKey(v.id, node)) === true;

function makeCtx(problem: VrpProblem): Ctx {
  const nodeOf = new Map(problem.passengers.map((p) => [p.id, p.node]));
  const ban = new Set<string>();
  for (const [vid, pid] of problem.forbidden ?? []) {
    const n = nodeOf.get(pid);
    if (n !== undefined) ban.add(banKey(vid, n));
  }
  const grp = problem.separateGroups ? new Map(problem.passengers.map((p) => [p.node, p.group ?? ""])) : undefined;
  return grp ? { m: problem.matrix, depot: problem.depot, dir: problem.direction, ban, grp } : { m: problem.matrix, depot: problem.depot, dir: problem.direction, ban };
}

/** True when this passenger is not allowed to ride with this vehicle/driver. */
/** True when this passenger's group differs from the passengers already in the vehicle (only with separateGroups). */
export function mixesGroups(problem: VrpProblem, passengerIds: string[], passengerId: string): boolean {
  if (!problem.separateGroups) return false;
  const groupOf = new Map(problem.passengers.map((p) => [p.id, p.group ?? ""]));
  const g = groupOf.get(passengerId);
  return passengerIds.some((id) => id !== passengerId && groupOf.get(id) !== g);
}

export function isForbidden(problem: VrpProblem, vehicleId: string, passengerId: string): boolean {
  return (problem.forbidden ?? []).some(([v, p]) => v === vehicleId && p === passengerId);
}

function ends(ctx: Ctx, v: VrpVehicle): [number, number] {
  return ctx.dir === "to_work" ? [v.node, ctx.depot] : [ctx.depot, v.node];
}

export function routeCost(ctx: Ctx, v: VrpVehicle, seq: number[]): number {
  if (seq.length === 0) return 0;
  const [start, end] = ends(ctx, v);
  let c = ctx.m[start]![seq[0]!]!;
  for (let i = 0; i < seq.length - 1; i++) c += ctx.m[seq[i]!]![seq[i + 1]!]!;
  return c + ctx.m[seq[seq.length - 1]!]![end]!;
}

function insertionCost(ctx: Ctx, v: VrpVehicle, seq: number[], node: number, pos: number): number {
  const [start, end] = ends(ctx, v);
  if (seq.length === 0) return ctx.m[start]![node]! + ctx.m[node]![end]!;
  const prev = pos === 0 ? start : seq[pos - 1]!;
  const next = pos === seq.length ? end : seq[pos]!;
  return ctx.m[prev]![node]! + ctx.m[node]![next]! - ctx.m[prev]![next]!;
}

function bestInsertion(ctx: Ctx, v: VrpVehicle, seq: number[], node: number) {
  let best = Infinity;
  let pos = 0;
  for (let p = 0; p <= seq.length; p++) {
    const c = insertionCost(ctx, v, seq, node, p);
    if (c < best) {
      best = c;
      pos = p;
    }
  }
  return { cost: best, pos };
}

function mulberry32(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Regret-2 insertion: place the passenger we would regret most not placing in its best route. */
function construct(ctx: Ctx, vehicles: VrpVehicle[], nodes: number[], noise: () => number) {
  const routes: number[][] = vehicles.map(() => []);
  const left = new Set(nodes);
  const unassigned: number[] = [];
  while (left.size) {
    let pick = -1;
    let pickRoute = -1;
    let pickPos = 0;
    let pickRegret = -Infinity;
    let pickBest = Infinity;
    for (const n of left) {
      let b1 = Infinity;
      let b2 = Infinity;
      let r1 = -1;
      let p1 = 0;
      vehicles.forEach((v, ri) => {
        if (routes[ri]!.length >= v.capacity || banned(ctx, v, n) || mixes(ctx, routes[ri]!, n)) return;
        const { cost, pos } = bestInsertion(ctx, v, routes[ri]!, n);
        const c = cost * noise();
        if (c < b1) {
          b2 = b1;
          b1 = c;
          r1 = ri;
          p1 = pos;
        } else if (c < b2) b2 = c;
      });
      if (r1 < 0) continue;
      const regret = b2 === Infinity ? 1e15 : b2 - b1;
      if (regret > pickRegret || (regret === pickRegret && b1 < pickBest)) {
        pick = n;
        pickRoute = r1;
        pickPos = p1;
        pickRegret = regret;
        pickBest = b1;
      }
    }
    if (pick < 0) {
      unassigned.push(...left);
      break;
    }
    routes[pickRoute]!.splice(pickPos, 0, pick);
    left.delete(pick);
  }
  return { routes, unassigned };
}

const EPS = 1e-6;

/** Improves a single route's stop order (2-opt + moving one stop). */
function improveRoute(ctx: Ctx, v: VrpVehicle, seq: number[]): number[] {
  let best = seq.slice();
  let bestCost = routeCost(ctx, v, best);
  let improved = true;
  while (improved) {
    improved = false;
    for (let i = 0; i < best.length - 1 && !improved; i++) {
      for (let j = i + 1; j < best.length && !improved; j++) {
        const cand = best.slice(0, i).concat(best.slice(i, j + 1).reverse(), best.slice(j + 1));
        const c = routeCost(ctx, v, cand);
        if (c < bestCost - EPS) {
          best = cand;
          bestCost = c;
          improved = true;
        }
      }
    }
    for (let i = 0; i < best.length && !improved; i++) {
      const node = best[i]!;
      const rest = best.slice(0, i).concat(best.slice(i + 1));
      for (let p = 0; p <= rest.length && !improved; p++) {
        if (p === i) continue;
        const cand = rest.slice(0, p).concat([node], rest.slice(p));
        const c = routeCost(ctx, v, cand);
        if (c < bestCost - EPS) {
          best = cand;
          bestCost = c;
          improved = true;
        }
      }
    }
  }
  return best;
}

/** Moves and swaps passengers between vehicles while the total distance drops. */
function improveAll(ctx: Ctx, vehicles: VrpVehicle[], routes: number[][]) {
  for (let r = 0; r < routes.length; r++) routes[r] = improveRoute(ctx, vehicles[r]!, routes[r]!);
  let improved = true;
  let guard = 0;
  while (improved && guard++ < 500) {
    improved = false;
    // relocate
    outer: for (let a = 0; a < routes.length; a++) {
      const ra = routes[a]!;
      for (let i = 0; i < ra.length; i++) {
        const node = ra[i]!;
        const aRest = ra.slice(0, i).concat(ra.slice(i + 1));
        const gain = routeCost(ctx, vehicles[a]!, ra) - routeCost(ctx, vehicles[a]!, aRest);
        for (let b = 0; b < routes.length; b++) {
          if (b === a || routes[b]!.length >= vehicles[b]!.capacity || banned(ctx, vehicles[b]!, node) || mixes(ctx, routes[b]!, node)) continue;
          const { cost, pos } = bestInsertion(ctx, vehicles[b]!, routes[b]!, node);
          if (cost < gain - EPS) {
            routes[a] = improveRoute(ctx, vehicles[a]!, aRest);
            const nb = routes[b]!.slice();
            nb.splice(pos, 0, node);
            routes[b] = improveRoute(ctx, vehicles[b]!, nb);
            improved = true;
            break outer;
          }
        }
      }
    }
    if (improved) continue;
    // swap
    outer2: for (let a = 0; a < routes.length; a++) {
      for (let b = a + 1; b < routes.length; b++) {
        const ra = routes[a]!;
        const rb = routes[b]!;
        const before = routeCost(ctx, vehicles[a]!, ra) + routeCost(ctx, vehicles[b]!, rb);
        for (let i = 0; i < ra.length; i++) {
          for (let j = 0; j < rb.length; j++) {
            if (banned(ctx, vehicles[a]!, rb[j]!) || banned(ctx, vehicles[b]!, ra[i]!) || mixes(ctx, ra, rb[j]!, i) || mixes(ctx, rb, ra[i]!, j)) continue;
            const na = ra.slice();
            const nb = rb.slice();
            na[i] = rb[j]!;
            nb[j] = ra[i]!;
            const after = routeCost(ctx, vehicles[a]!, na) + routeCost(ctx, vehicles[b]!, nb);
            if (after < before - EPS) {
              routes[a] = improveRoute(ctx, vehicles[a]!, na);
              routes[b] = improveRoute(ctx, vehicles[b]!, nb);
              improved = true;
              break outer2;
            }
          }
        }
      }
    }
  }
  return routes;
}

export function solveVrp(problem: VrpProblem, opts: { restarts?: number; timeBudgetMs?: number; seed?: number } = {}): VrpSolution {
  const ctx = makeCtx(problem);
  const vehicles = problem.vehicles.filter((v) => v.capacity > 0);
  const byNode = new Map(problem.passengers.map((p) => [p.node, p.id]));
  const nodes = problem.passengers.map((p) => p.node);
  const restarts = opts.restarts ?? 40;
  const budget = opts.timeBudgetMs ?? 2500;
  const rand = mulberry32(opts.seed ?? 7);
  const startAt = Date.now();

  let best: { routes: number[][]; unassigned: number[]; cost: number } | null = null;
  for (let k = 0; k <= restarts; k++) {
    const noise = k === 0 ? () => 1 : () => 1 + (rand() - 0.5) * 0.4;
    const { routes, unassigned } = construct(ctx, vehicles, nodes, noise);
    improveAll(ctx, vehicles, routes);
    const cost = routes.reduce((s, r, i) => s + routeCost(ctx, vehicles[i]!, r), 0);
    if (!best || unassigned.length < best.unassigned.length || (unassigned.length === best.unassigned.length && cost < best.cost - EPS)) {
      best = { routes, unassigned, cost };
    }
    if (Date.now() - startAt > budget) break;
  }
  const b = best!;
  return {
    routes: vehicles.map((v, i) => ({
      vehicleId: v.id,
      passengerIds: b.routes[i]!.map((n) => byNode.get(n)!),
      cost: routeCost(ctx, v, b.routes[i]!),
    })),
    unassigned: b.unassigned.map((n) => byNode.get(n)!),
    totalCost: b.cost,
  };
}

/** Best stop order for one vehicle and a fixed set of passengers (used after manual moves). */
export function optimizeOrder(problem: VrpProblem, vehicleId: string, passengerIds: string[]): VrpRoute {
  const ctx = makeCtx(problem);
  const v = problem.vehicles.find((x) => x.id === vehicleId)!;
  const nodeOf = new Map(problem.passengers.map((p) => [p.id, p.node]));
  const idOf = new Map(problem.passengers.map((p) => [p.node, p.id]));
  let seq: number[] = [];
  for (const id of passengerIds) {
    const n = nodeOf.get(id)!;
    seq.splice(bestInsertion(ctx, v, seq, n).pos, 0, n);
  }
  seq = improveRoute(ctx, v, seq);
  return { vehicleId, passengerIds: seq.map((n) => idOf.get(n)!), cost: routeCost(ctx, v, seq) };
}

/** Cost of a given order (for showing totals). */
export function costOf(problem: VrpProblem, vehicleId: string, passengerIds: string[]): number {
  const ctx = makeCtx(problem);
  const v = problem.vehicles.find((x) => x.id === vehicleId)!;
  const nodeOf = new Map(problem.passengers.map((p) => [p.id, p.node]));
  return routeCost(ctx, v, passengerIds.map((id) => nodeOf.get(id)!));
}
