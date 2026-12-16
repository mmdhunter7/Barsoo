import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { isValidUsername, normalizeUsername, usernameToEmail, toEnDigits } from "@/lib/fa";
import { ownedAvatarPath, personDatabaseError } from "@/lib/security-rules";
import { verifyAdminSetupCode } from "@/lib/admin-setup";

const usernameSchema = z
  .string()
  .refine(isValidUsername, "نام کاربری باید ۳ تا ۳۲ حرف لاتین، عدد، نقطه، خط تیره یا زیرخط باشد")
  .transform(normalizeUsername);
const passwordSchema = z.string().min(6, "رمز عبور حداقل ۶ کاراکتر باشد").max(72);
const optText = z
  .string()
  .trim()
  .max(500)
  .optional()
  .nullable()
  .transform((v) => (v ? v : null));
const optNum = z.number().finite().optional().nullable().transform((v) => (v === undefined ? null : v));

const baseFields = {
  fullName: z.string().trim().min(2, "نام کامل را وارد کنید").max(120),
  personnelId: optText,
  phone: optText,
  avatarUrl: optText,
};

const driverFields = z.object({
  vehicleId: z.string().uuid().optional().nullable().transform((v) => v ?? null),
  emergencyPhone: z.string().transform(v => toEnDigits(v).trim()).refine(v => !v || /^(?:\+98|0)\d{10}$/.test(v), "شماره تماس ضروری معتبر نیست"),
  monthlySalary: z.number().int().min(0).max(100_000_000_000),
  startAddress: optText,
  startLat: optNum,
  startLng: optNum,
});

const employeeFields = z.object({
  department: optText,
  homeAddress: optText,
  homeLat: optNum,
  homeLng: optNum,
  transportPreference: z.enum(["both", "morning", "afternoon", "none"]),
  gender: z.enum(["male", "female"]).optional().nullable().transform((v) => v ?? null),
});

const createSchema = z.discriminatedUnion("role", [
  z.object({ role: z.literal("driver"), username: usernameSchema, password: passwordSchema, ...baseFields, driver: driverFields }),
  z.object({ role: z.literal("employee"), username: usernameSchema, password: passwordSchema, ...baseFields, employee: employeeFields }),
]);

const updateSchema = z.discriminatedUnion("role", [
  z.object({ role: z.literal("driver"), id: z.string().uuid(), username: usernameSchema, password: passwordSchema.optional().or(z.literal("")), ...baseFields, driver: driverFields }),
  z.object({ role: z.literal("employee"), id: z.string().uuid(), username: usernameSchema, password: passwordSchema.optional().or(z.literal("")), ...baseFields, employee: employeeFields }),
]);

async function assertAdmin(supabase: SupabaseClient<Database>, userId: string) {
  const { data } = await supabase.rpc("has_role", { _user_id: userId, _role: "admin" });
  if (!data) throw new Error("دسترسی فقط برای مدیر سیستم مجاز است");
}

function friendlyAuthError(message: string): string {
  if (/already been registered|already exists|duplicate/i.test(message)) return "این نام کاربری قبلاً استفاده شده است";
  return message;
}

/** Private-code provisioning only; database serialization prevents two initial admins. */
export const bootstrapAdmin = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) =>
    z.object({ username: usernameSchema, password: passwordSchema, fullName: baseFields.fullName, setupCode: z.string().min(8).max(256) }).parse(input),
  )
  .handler(async ({ data }) => {
    verifyAdminSetupCode(data.setupCode, process.env['ADMIN_SETUP_CODE']);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { count, error: countError } = await supabaseAdmin.from("user_roles").select("id", { count: "exact", head: true }).eq("role", "admin");
    if (countError || count === null) throw new Error("بررسی وضعیت راه‌اندازی انجام نشد؛ دوباره تلاش کنید");
    if (count > 0) throw new Error("مدیر سیستم قبلاً ایجاد شده است");

    const { data: created, error } = await supabaseAdmin.auth.admin.createUser({
      email: usernameToEmail(data.username),
      password: toEnDigits(data.password),
      email_confirm: true,
      user_metadata: { username: data.username, full_name: data.fullName },
    });
    if (error || !created.user) throw new Error(/already been registered|already exists|duplicate/i.test(error?.message ?? '') ? "این نام کاربری قبلاً استفاده شده است" : "ایجاد حساب انجام نشد؛ دوباره تلاش کنید");
    const id = created.user.id;
    const { data: completed, error: completionError } = await supabaseAdmin.rpc('complete_initial_admin', {
      _user_id: id, _username: data.username, _full_name: data.fullName,
    });
    if (completionError || completed !== true) {
      await supabaseAdmin.auth.admin.deleteUser(id);
      throw new Error("راه‌اندازی انجام نشد یا مدیر قبلاً ثبت شده است؛ صفحه را تازه کنید");
    }
    return { ok: true };
  });

export const createPerson = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => createSchema.parse(input))
  .handler(async ({ data, context }) => {
    await assertAdmin(context.supabase, context.userId);
    if (data.role === "driver" && !data.driver.emergencyPhone) throw new Error("شماره تماس ضروری را وارد کنید");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

    const { data: created, error } = await supabaseAdmin.auth.admin.createUser({
      email: usernameToEmail(data.username),
      password: toEnDigits(data.password),
      email_confirm: true,
      user_metadata: { username: data.username, full_name: data.fullName },
    });
    if (error || !created.user) throw new Error(friendlyAuthError(error?.message ?? "خطا در ایجاد حساب"));
    const id = created.user.id;

    try {
      const p = await supabaseAdmin.from("profiles").insert({
        id,
        username: data.username,
        full_name: data.fullName,
        personnel_id: data.personnelId,
        phone: data.phone,
        avatar_url: data.avatarUrl,
      });
      if (p.error) throw new Error(p.error.message);
      const r = await supabaseAdmin.from("user_roles").insert({ user_id: id, role: data.role });
      if (r.error) throw new Error(r.error.message);
      if (data.role === "driver") {
        const d = await supabaseAdmin.from("drivers").insert({
          id,
          vehicle_id: data.driver.vehicleId,
          monthly_salary: data.driver.monthlySalary,
          emergency_phone: data.driver.emergencyPhone || null,
          start_address: data.driver.startAddress,
          start_lat: data.driver.startLat,
          start_lng: data.driver.startLng,
        });
        if (d.error) throw new Error(personDatabaseError(d.error.message));
      } else {
        const e = await supabaseAdmin.from("employees").insert({
          id,
          department: data.employee.department,
          home_address: data.employee.homeAddress,
          home_lat: data.employee.homeLat,
          home_lng: data.employee.homeLng,
          transport_preference: data.employee.transportPreference,
          gender: data.employee.gender,
        });
        if (e.error) throw new Error(e.error.message);
      }
    } catch (err) {
      await supabaseAdmin.auth.admin.deleteUser(id);
      throw err;
    }
    return { id };
  });

export const updatePerson = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => updateSchema.parse(input))
  .handler(async ({ data, context }) => {
    await assertAdmin(context.supabase, context.userId);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

    const { data: existing } = await supabaseAdmin.from("user_roles").select("role").eq("user_id", data.id).eq("role", data.role).maybeSingle();
    if (!existing) throw new Error("کاربر یافت نشد");

    // Only touch the auth account when something actually changes: re-sending an
    // unchanged email makes GoTrue run its email-change flow and reject the update
    // with "already been registered" (every edit then fails as a duplicate username).
    const { data: currentProfile } = await supabaseAdmin.from("profiles").select("username").eq("id", data.id).maybeSingle();
    const usernameChanged = normalizeUsername(currentProfile?.username ?? "") !== data.username;
    const authUpdate: { email?: string; password?: string; email_confirm?: boolean } = {};
    if (usernameChanged) {
      authUpdate.email = usernameToEmail(data.username);
      authUpdate.email_confirm = true;
    }
    if (data.password) authUpdate.password = toEnDigits(data.password);
    if (Object.keys(authUpdate).length > 0) {
      const { error: authErr } = await supabaseAdmin.auth.admin.updateUserById(data.id, authUpdate);
      if (authErr) throw new Error(friendlyAuthError(authErr.message));
    }

    const p = await supabaseAdmin
      .from("profiles")
      .update({ username: data.username, full_name: data.fullName, personnel_id: data.personnelId, phone: data.phone, avatar_url: data.avatarUrl })
      .eq("id", data.id);
    if (p.error) throw new Error(/username/.test(p.error.message) ? "این نام کاربری قبلاً استفاده شده است" : p.error.message);

    if (data.role === "driver") {
      const d = await supabaseAdmin
        .from("drivers")
        .update({
          vehicle_id: data.driver.vehicleId,
          monthly_salary: data.driver.monthlySalary,
          emergency_phone: data.driver.emergencyPhone || null,
          start_address: data.driver.startAddress,
          start_lat: data.driver.startLat,
          start_lng: data.driver.startLng,
        })
        .eq("id", data.id);
      if (d.error) throw new Error(personDatabaseError(d.error.message));
    } else {
      const e = await supabaseAdmin
        .from("employees")
        .update({
          department: data.employee.department,
          home_address: data.employee.homeAddress,
          home_lat: data.employee.homeLat,
          home_lng: data.employee.homeLng,
          transport_preference: data.employee.transportPreference,
          gender: data.employee.gender,
        })
        .eq("id", data.id);
      if (e.error) throw new Error(e.error.message);
    }
    return { ok: true };
  });

export const setPersonActive = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => z.object({ id: z.string().uuid(), active: z.boolean() }).parse(input))
  .handler(async ({ data, context }) => {
    await assertAdmin(context.supabase, context.userId);
    if (data.id === context.userId) throw new Error("نمی‌توانید حساب خودتان را غیرفعال کنید");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { error: authErr } = await supabaseAdmin.auth.admin.updateUserById(data.id, {
      ban_duration: data.active ? "none" : "876000h",
    });
    if (authErr) throw new Error(authErr.message);
    const { error } = await supabaseAdmin.from("profiles").update({ is_active: data.active }).eq("id", data.id);
    if (error) throw new Error(error.message);
    return { ok: true };
  });

/** Permanently removes a driver or employee together with their sign-in account. Admin accounts are never removable here. */
export const deletePerson = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => z.object({ id: z.string().uuid() }).parse(input))
  .handler(async ({ data, context }) => {
    await assertAdmin(context.supabase, context.userId);
    if (data.id === context.userId) throw new Error("نمی‌توانید حساب خودتان را حذف کنید");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: roles } = await supabaseAdmin.from("user_roles").select("role").eq("user_id", data.id);
    const owned = (roles ?? []).map((r) => r.role);
    if (!owned.length) throw new Error("کاربر یافت نشد");
    if (owned.includes("admin")) throw new Error("حساب مدیر از این بخش قابل حذف نیست");
    const { data: profile } = await supabaseAdmin.from("profiles").select("avatar_url").eq("id", data.id).maybeSingle();
    const { error } = await supabaseAdmin.auth.admin.deleteUser(data.id);
    if (error) throw new Error("حذف حساب انجام نشد؛ دوباره تلاش کنید");
    // Nothing cascades from auth.users to the app tables, so the profile row must be
    // removed here too — otherwise the person stays visible in the drivers/employees lists.
    // Soft-delete keeps historical records (missions, payroll) reachable in the archive.
    const { error: profileError } = await supabaseAdmin
      .from("profiles")
      .update({ deleted_at: new Date().toISOString(), is_active: false, updated_at: new Date().toISOString() })
      .eq("id", data.id);
    if (profileError) throw new Error("حذف اطلاعات کاربر انجام نشد؛ دوباره تلاش کنید");
    const avatar = ownedAvatarPath(profile?.avatar_url, data.id);
    if (avatar) await supabaseAdmin.storage.from("avatars").remove([avatar]);
    return { ok: true };
  });
