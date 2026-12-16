import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
const state = vi.hoisted(() => ({ admin: true, adminCount: 0 as number | null, countError: false, completionError: false, avatar: "other-user/photo.png", driverError: false, calls: [] as string[], removed: [] as string[] }));
vi.mock("@/integrations/supabase/auth-middleware", () => ({ requireSupabaseAuth: "authenticated" }));
vi.mock("@tanstack/react-start", () => ({ createServerFn: () => {
  let authenticated = false;
  const chain = {
    middleware: () => { authenticated = true; return chain; },
    inputValidator: () => chain,
    handler: (fn: (args: { data: unknown; context?: unknown }) => unknown) => (args: { data: unknown; context?: unknown }) => {
      if (authenticated && !args.context) throw new Error("Unauthorized");
      return fn(args);
    },
  };
  return chain;
} }));
vi.mock("@/integrations/supabase/client.server", () => ({ supabaseAdmin: {
  rpc: async () => { state.calls.push('complete-admin'); return { data: !state.completionError, error: state.completionError ? { message: 'private database detail' } : null }; },
  auth: { admin: {
    createUser: async () => { state.calls.push("create-user"); return { data: { user: { id: "target-user" } }, error: null }; },
    updateUserById: async () => ({ error: null }),
    deleteUser: async () => { state.calls.push("delete-user"); return { error: null }; },
  } },
  storage: { from: () => ({ remove: async (paths: string[]) => { state.removed.push(...paths); } }) },
  from: (table: string) => {
    const response = () => ({ data: table === "user_roles" ? [{ role: "driver" }] : { avatar_url: state.avatar }, error: state.countError || (table === "drivers" && state.driverError) ? { message: 'violates constraint "drivers_vehicle_id_fkey"' } : null, count: state.adminCount });
    const chain = { select: () => chain, eq: () => chain, insert: () => chain, update: () => chain,
      maybeSingle: async () => ({ ...response(), data: table === "user_roles" ? { role: "driver" } : response().data }),
      then: (resolve: (v: unknown) => unknown) => Promise.resolve(response()).then(resolve) };
    return chain;
  },
} }));
import { bootstrapAdmin, createPerson, updatePerson, deletePerson } from "./users.functions";
const context = { userId: "admin-user", supabase: { rpc: async () => ({ data: state.admin }) } };
type Invoke = (args: { data: unknown; context?: typeof context }) => Promise<unknown>;
const person = { role: "driver", id: "target-user", username: "driver", password: "password", fullName: "راننده آزمایشی", driver: { vehicleId: "invalid-reference", monthlySalary: 0, emergencyPhone: '09123456789' } };
const setupCode = 'test-only-private-setup-credential';
beforeEach(() => { state.admin = true; state.adminCount = 0; state.countError = false; state.completionError = false; state.avatar = "other-user/photo.png"; state.calls = []; state.removed = []; state.driverError = false; vi.stubEnv('ADMIN_SETUP_CODE', setupCode); });
afterEach(() => { vi.unstubAllEnvs(); });
describe("selected account security fixes", () => {
  it("rejects first-admin creation without a private setup code", async () => {
    await expect((bootstrapAdmin as unknown as Invoke)({ data: person })).rejects.toThrow('کد راه‌اندازی معتبر نیست');
    expect(state.calls).toEqual([]);
  });
  it("does not accept being signed in as a substitute for the private setup code", async () => {
    state.admin = false;
    await expect((bootstrapAdmin as unknown as Invoke)({ data: person, context })).rejects.toThrow();
    expect(state.calls).toEqual([]);
  });
  it('creates the first account with the correct private code and completes it atomically', async () => {
    await expect((bootstrapAdmin as unknown as Invoke)({ data: { ...person, setupCode } })).resolves.toEqual({ ok: true });
    expect(state.calls).toEqual(['create-user', 'complete-admin']);
  });
  it('refuses setup after an administrator exists', async () => {
    state.adminCount = 1;
    await expect((bootstrapAdmin as unknown as Invoke)({ data: { ...person, setupCode } })).rejects.toThrow('مدیر سیستم قبلاً ایجاد شده است');
    expect(state.calls).toEqual([]);
  });
  it('fails closed when checking existing administrators fails', async () => {
    state.countError = true;
    await expect((bootstrapAdmin as unknown as Invoke)({ data: { ...person, setupCode } })).rejects.toThrow('بررسی وضعیت');
    expect(state.calls).toEqual([]);
  });
  it('removes the new auth account when atomic completion fails', async () => {
    state.completionError = true;
    await expect((bootstrapAdmin as unknown as Invoke)({ data: { ...person, setupCode } })).rejects.toThrow('راه‌اندازی انجام نشد');
    expect(state.calls).toEqual(['create-user', 'complete-admin', 'delete-user']);
  });
  it("does not delete a foreign avatar when removing a user", async () => {
    await (deletePerson as unknown as Invoke)({ data: { id: "target-user" }, context });
    expect(state.calls).toContain("delete-user");
    expect(state.removed).toEqual([]);
  });
  it("still deletes the removed user's own avatar", async () => {
    state.avatar = "target-user/photo.png";
    await (deletePerson as unknown as Invoke)({ data: { id: "target-user" }, context });
    expect(state.removed).toEqual(["target-user/photo.png"]);
  });
  it("sanitizes failed driver creation", async () => {
    state.driverError = true;
    await expect((createPerson as unknown as Invoke)({ data: person, context })).rejects.toThrow("ذخیره اطلاعات انجام نشد");
    expect(state.calls).toContain("delete-user");
  });
  it("sanitizes failed driver editing", async () => {
    state.driverError = true;
    await expect((updatePerson as unknown as Invoke)({ data: person, context })).rejects.toThrow("ذخیره اطلاعات انجام نشد");
  });
});