import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { assertAdmin } from "@/lib/admin-check";
import { buildPayrollPayload, jalaliMonthRange, parseJalaliMonth, type PayrollMission, type PayrollStandby } from "@/lib/accounting";

const monthSchema = z.string().refine((value) => {
  try {
    parseJalaliMonth(value);
    return true;
  } catch {
    return false;
  }
}, "ماه حسابداری معتبر نیست");

export const updateStandbyRate = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => z.object({ standbyFee: z.number().int().min(0).max(100_000_000_000) }).parse(input))
  .handler(async ({ data, context }) => {
    await assertAdmin(context.supabase, context.userId);
    const { error } = await context.supabase.from("accounting_rates").upsert({
      id: 1,
      standby_fee: data.standbyFee,
      updated_at: new Date().toISOString(),
    });
    if (error) throw new Error("ذخیره مبلغ در اختیاری انجام نشد");
    return { standbyFee: data.standbyFee };
  });

export const savePayrollStatement = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => z.object({ driverId: z.string().uuid(), month: monthSchema }).parse(input))
  .handler(async ({ data, context }) => {
    await assertAdmin(context.supabase, context.userId);
    const range = jalaliMonthRange(data.month);
    const [driverResult, missionsResult, standbyResult] = await Promise.all([
      context.supabase.from("drivers").select("monthly_salary, profile:profiles!inner(full_name)").eq("id", data.driverId).single(),
      context.supabase
        .from("missions")
        .select("id, mission_date, origin_label, destination_label, fee")
        .eq("driver_id", data.driverId)
        .eq("kind", "mission")
        .gte("mission_date", range.from)
        .lte("mission_date", range.to)
        .is("deleted_at", null)
        .order("mission_date")
        .limit(1000),
      context.supabase
        .from("standby_records")
        .select("id, duty_date, notes, fee")
        .eq("driver_id", data.driverId)
        .gte("duty_date", range.from)
        .lte("duty_date", range.to)
        .is("deleted_at", null)
        .order("duty_date")
        .limit(1000),
    ]);
    if (driverResult.error || !driverResult.data) throw new Error("راننده برای صورت‌وضعیت پیدا نشد");
    if (missionsResult.error || standbyResult.error) throw new Error("محاسبه کارکرد انجام نشد؛ دوباره تلاش کنید");
    const payload = buildPayrollPayload({
      driverId: data.driverId,
      driverName: driverResult.data.profile.full_name,
      month: data.month,
      salary: driverResult.data.monthly_salary,
      missions: (missionsResult.data ?? []) as PayrollMission[],
      standby: (standbyResult.data ?? []) as PayrollStandby[],
    });
    const { data: statement, error } = await context.supabase
      .from("payroll_statements")
      .upsert({ driver_id: data.driverId, month: data.month, payload, deleted_at: null }, { onConflict: "driver_id,month" })
      .select("id, created_at")
      .single();
    if (error || !statement) throw new Error("ذخیره صورت‌وضعیت در پوشه راننده انجام نشد");
    return { statement, payload };
  });
