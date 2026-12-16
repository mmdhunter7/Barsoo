import { beforeEach, describe, expect, it, vi } from "vitest";

const state = vi.hoisted(() => ({ rows: [] as Array<{ id: string; kind: string; mission_date: string; driver_id?: string; duty_date?: string; stops: [] }> }));
vi.mock("@/integrations/supabase/client", () => ({
  supabase: { from: () => {
    let rows = [...state.rows];
    const chain = {
      select: () => chain,
      eq: (key: string, value: string) => { rows = rows.filter((row) => row[key as keyof typeof row] === value); return chain; },
      is: (key: string, value: unknown) => { rows = rows.filter((row) => (row[key as keyof typeof row] ?? null) === value); return chain; },
      gte: () => chain,
      lte: () => chain,
      or: () => chain,
      order: () => chain,
      limit: (count: number) => { rows = rows.slice(0, count); return chain; },
      then: (resolve: (value: unknown) => unknown) => Promise.resolve({ data: rows, count: rows.length, error: null }).then(resolve),
    };
    return chain;
  } },
}));
import { QueryClient } from "@tanstack/react-query";
import { missionHistoryQuery, missionsByDateQuery, standbyHistoryQuery, historyTotalQuery } from "./queries";

beforeEach(() => {
  state.rows = ["morning", "afternoon", "mission"].map((kind, index) => ({ id: String(index), kind, mission_date: "2026-11-29", stops: [] }));
});
describe("mission and service separation", () => {
  it("counts every mission, not only the current 20-row page, excluding service arrangements", async () => {
    state.rows = Array.from({ length: 45 }, (_, i) => ({ id: String(i), kind: i < 25 ? "mission" : "morning", mission_date: "2026-11-29", stops: [] }));
    expect(await new QueryClient().fetchQuery(historyTotalQuery("mission"))).toBe(25);
  });
  it("counts all standby records in the selected driver folder", async () => {
    const driverId = "11111111-1111-4111-8111-111111111111";
    state.rows = Array.from({ length: 45 }, (_, i) => ({ id: String(i), kind: "", driver_id: i < 25 ? driverId : "22222222-2222-4222-8222-222222222222", mission_date: "2026-11-29", stops: [] }));
    expect(await new QueryClient().fetchQuery(historyTotalQuery("standby", driverId))).toBe(25);
  });
  it("filters a driver's missions before pagination", async () => {
    const driverId = "11111111-1111-4111-8111-111111111111";
    state.rows = Array.from({ length: 25 }, (_, i) => ({ id: String(i), kind: "mission", mission_date: "2026-11-29", driver_id: "22222222-2222-4222-8222-222222222222", stops: [] }));
    state.rows.push({ id: "own", kind: "mission", mission_date: "2026-11-29", driver_id: driverId, stops: [] });
    const result = await new QueryClient().fetchQuery(missionHistoryQuery({ from: "2026-11-29", to: "2026-11-29", driverId }));
    expect(result.rows.map((r) => r.id)).toEqual(["own"]);
  });
  it("filters a driver's standby history before pagination", async () => {
    const driverId = "11111111-1111-4111-8111-111111111111";
    state.rows = Array.from({ length: 25 }, (_, i) => ({ id: String(i), kind: "", mission_date: "2026-11-29", duty_date: "2026-11-29", driver_id: "22222222-2222-4222-8222-222222222222", stops: [] }));
    state.rows.push({ id: "own", kind: "", mission_date: "2026-11-29", duty_date: "2026-11-29", driver_id: driverId, stops: [] });
    const result = await new QueryClient().fetchQuery(standbyHistoryQuery({ from: "2026-11-29", to: "2026-11-29", driverId }));
    expect(result.rows.map((r) => r.id)).toEqual(["own"]);
  });
  it("excludes both morning and afternoon services from mission history", async () => {
    const client = new QueryClient();
    const result = await client.fetchQuery(missionHistoryQuery({ from: "2026-11-29", to: "2026-11-29" }));
    expect(result.rows.map((row) => row.kind)).toEqual(["mission"]);
  });
  it("still exposes service arrangements to the shared day query", async () => {
    const client = new QueryClient();
    const result = await client.fetchQuery(missionsByDateQuery("2026-11-29"));
    expect(result.map((row) => row.kind)).toEqual(["morning", "afternoon", "mission"]);
  });
  it("filters services before the bounded history page is selected", async () => {
    state.rows = Array.from({ length: 25 }, (_, index) => ({ id: String(index), kind: "morning", mission_date: "2026-11-29", stops: [] }));
    state.rows.push({ id: "independent", kind: "mission", mission_date: "2026-11-29", stops: [] });
    const client = new QueryClient();
    const result = await client.fetchQuery(missionHistoryQuery({ from: "2026-11-29", to: "2026-11-29" }));
    expect(result.rows.map((row) => row.id)).toEqual(["independent"]);
  });
});