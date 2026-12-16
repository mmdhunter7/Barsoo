import { describe, expect, it, vi, beforeEach } from "vitest";
const state = vi.hoisted(() => ({ failInsert: false, writes: [] as { table: string; data: unknown }[] }));
vi.mock("@/integrations/supabase/auth-middleware", () => ({ requireSupabaseAuth: {} }));
vi.mock("@/lib/admin-check", () => ({ assertAdmin: async () => {} }));
vi.mock("@tanstack/react-start", () => ({ createServerFn: () => {
  const chain = { middleware: () => chain, inputValidator: () => chain, handler: (fn: (args: unknown) => unknown) => fn }; return chain;
} }));
import { saveMissions } from "./missions.functions";
const driver = "11111111-1111-4111-8111-111111111111";
const traveler = "22222222-2222-4222-8222-222222222222";
const context = { userId: "admin", supabase: { from: (table: string) => {
  const chain = {
    insert: (data: unknown) => { state.writes.push({ table, data }); return chain; },
    select: () => chain,
    single: async () => ({ data: { id: "saved-mission" }, error: state.failInsert ? { message: 'violates constraint "missions_vehicle_id_fkey"' } : null }),
    then: (resolve: (value: unknown) => unknown) => Promise.resolve({ error: null }).then(resolve),
  }; return chain;
} } };
const mission = { driverId: driver, driverName: "اقای حیدری", departureTime: "08:00", originLabel: "فرودگاه کرمان", destinationLabel: "شرکت", stops: [{ employeeId: null, flightTravelerId: traveler, passengerName: "مسافر پروازی" }] };
const save = saveMissions as unknown as (args: { data: { date: string; folderId: string; kind: string; replacePlan: boolean; missions: typeof mission[] }; context: typeof context }) => Promise<unknown>;
beforeEach(() => { state.writes = []; state.failInsert = false; });
describe("mission folders and flying passengers", () => {
  it("does not disclose constraints when mission creation fails", async () => {
    state.failInsert = true;
    await expect(save({ data: { date: "2026-12-06", folderId: driver, kind: "mission", replacePlan: false, missions: [mission] }, context })).rejects.toThrow("ثبت مأموریت انجام نشد");
  });
  it("rejects creating a mission for a different driver than the selected folder", async () => {
    await expect(save({ data: { date: "2026-12-06", folderId: traveler, kind: "mission", replacePlan: false, missions: [mission] }, context })).rejects.toThrow();
    expect(state.writes).toHaveLength(0);
  });
  it("stores the driver's mission and the linked flying passenger", async () => {
    await save({ data: { date: "2026-12-06", folderId: driver, kind: "mission", replacePlan: false, missions: [mission] }, context });
    expect(state.writes[0]?.data).toMatchObject({ driver_id: driver, kind: "mission" });
    expect(state.writes[1]?.data).toEqual([expect.objectContaining({ flight_traveler_id: traveler, passenger_name: "مسافر پروازی", mission_id: "saved-mission" })]);
  });
});
