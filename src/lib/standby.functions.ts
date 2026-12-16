import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { assertAdmin } from "@/lib/admin-check";
import { folderDriver } from "@/lib/record-rules";

export const submitStandby = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => z.object({ driverId: z.string().uuid(), folderId: z.string().uuid().nullable().optional(), date: z.iso.date(), notes: z.string().trim().max(500) }).parse(input))
  .handler(async ({ data, context }) => {
    await assertAdmin(context.supabase, context.userId);
    folderDriver(data.folderId, data.driverId);
    const { data: driver, error } = await context.supabase.from("drivers").select("id, profile:profiles!inner(full_name,is_active), vehicle:vehicles(model,plate_number)").eq("id", data.driverId).single();
    if (error || !driver?.profile.is_active) throw new Error("رانندهٔ فعال یافت نشد");
    const { data: rate } = await context.supabase.from("accounting_rates").select("standby_fee").eq("id",1).single();
    const { data: row, error: saveError } = await context.supabase.from("standby_records").insert({
      fee: rate?.standby_fee ?? null,
      driver_id: driver.id, driver_name: driver.profile.full_name,
      vehicle_label: driver.vehicle ? `${driver.vehicle.model} — ${driver.vehicle.plate_number}` : null,
      duty_date: data.date, notes: data.notes || null, created_by: context.userId,
    }).select("*").single();
    if (saveError) throw new Error(saveError.message);
    return row;
  });

export const deleteStandby = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => z.object({ id: z.string().uuid() }).parse(input))
  .handler(async ({ data, context }) => {
    await assertAdmin(context.supabase, context.userId);
    const { data: removed, error } = await context.supabase.from("standby_records").delete().eq("id", data.id).select("id");
    if (error || !removed?.length) throw new Error("حذف سابقه انجام نشد");
    return { ok: true };
  });

export const updateStandby = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => z.object({ id: z.string().uuid(), driverId: z.string().uuid(), date: z.iso.date(), notes: z.string().trim().max(500) }).parse(input))
  .handler(async ({ data, context }) => {
    await assertAdmin(context.supabase, context.userId);
    const { data: existing, error: readError } = await context.supabase.from("standby_records").select("driver_id").eq("id", data.id).single();
    if (readError || !existing) throw new Error("سابقه یافت نشد");
    folderDriver(existing.driver_id, data.driverId);
    const changes = { duty_date: data.date, notes: data.notes || null };
    const { data: row, error } = await context.supabase.from("standby_records").update(changes).eq("id", data.id).select("*").single();
    if (error) throw new Error(error.message);
    return row;
  });