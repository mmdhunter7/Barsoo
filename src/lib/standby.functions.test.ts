import { beforeEach, describe, expect, it, vi } from "vitest";

const state = vi.hoisted(() => ({ admin: true, deleted: false, notes: "", date: "2000-01-01" }));
vi.mock("@/integrations/supabase/auth-middleware", () => ({ requireSupabaseAuth: {} }));
vi.mock("@/lib/admin-check", () => ({ assertAdmin: async () => { if (!state.admin) throw new Error("Forbidden"); } }));
vi.mock("@tanstack/react-start", () => ({ createServerFn: () => {
  const chain = { middleware: () => chain, inputValidator: () => chain, handler: (fn: (args: unknown) => unknown) => fn };
  return chain;
} }));
import { deleteStandby, updateStandby } from "./standby.functions";

const id = "11111111-1111-4111-8111-111111111111";
function context() {
  return { userId: "admin", supabase: { from: () => {
    let operation = "read";
    const chain = {
      select: () => chain, eq: () => chain,
      delete: () => { operation = "delete"; return chain; },
      update: (value: { notes: string; duty_date: string }) => { operation = "update"; state.notes = value.notes; state.date = value.duty_date; return chain; },
      single: async () => ({ data: operation === "read" ? { driver_id: id } : { id, notes: state.notes, duty_date: state.date }, error: null }),
      then: (resolve: (value: unknown) => unknown) => { if (operation === "delete") state.deleted = true; return Promise.resolve({ data: [{ id }], error: null }).then(resolve); },
    }; return chain;
  } } };
}
// The mock executes the authenticated handler directly to test its authorization and mutation rules.
const remove = deleteStandby as unknown as (args: { data: { id: string }; context: ReturnType<typeof context> }) => Promise<unknown>;
const update = updateStandby as unknown as (args: { data: { id: string; driverId: string; date: string; notes: string }; context: ReturnType<typeof context> }) => Promise<unknown>;
beforeEach(() => { state.admin = true; state.deleted = false; state.notes = ""; state.date = "2000-01-01"; });
describe("editable standby", () => {
  it("keeps edited records in their original driver's folder", async () => { await expect(update({ data: { id, driverId: "22222222-2222-4222-8222-222222222222", date: "2000-01-02", notes: "اصلاح" }, context: context() })).rejects.toThrow(); expect(state.date).toBe("2000-01-01"); });
  it("lets admins delete an old standby without a countdown", async () => { await remove({ data: { id }, context: context() }); expect(state.deleted).toBe(true); });
  it("lets admins edit the date and notes of old standby", async () => { await update({ data: { id, driverId: id, date: "2000-01-02", notes: "اصلاح" }, context: context() }); expect(state.date).toBe("2000-01-02"); expect(state.notes).toBe("اصلاح"); });
  it("rejects non-admin deletion", async () => { state.admin = false; await expect(remove({ data: { id }, context: context() })).rejects.toThrow("Forbidden"); expect(state.deleted).toBe(false); });
  it("rejects non-admin editing", async () => { state.admin = false; await expect(update({ data: { id, driverId: id, date: "2000-01-02", notes: "اصلاح" }, context: context() })).rejects.toThrow("Forbidden"); expect(state.date).toBe("2000-01-01"); });
});