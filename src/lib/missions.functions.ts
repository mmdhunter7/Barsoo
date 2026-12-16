// Saving service plans / missions and sending their SMS notifications.
import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { assertAdmin } from "@/lib/admin-check";
import { folderDriver } from "@/lib/record-rules";
import { buildDriverSms, buildPassengerSms, normalizeIranMobile, type MissionKind } from "@/lib/sms";

const hhmm = z.string().regex(/^\d{2}:\d{2}(:\d{2})?$/);
const optNum = z.number().finite().nullable().optional().transform((v) => v ?? null);
const optText = z.string().trim().max(500).nullable().optional().transform((v) => (v ? v : null));

const stopSchema = z.object({
  flightTravelerId: z.string().uuid().nullable().optional().transform((v) => v ?? null),
  employeeId: z.string().uuid().nullable().optional().transform((v) => v ?? null),
  passengerName: z.string().trim().min(1).max(120),
  passengerPhone: optText,
  address: optText,
  lat: optNum,
  lng: optNum,
  eta: hhmm.nullable().optional().transform((v) => v ?? null),
});

const missionSchema = z.object({
  fee: z.number().int().min(0).max(100_000_000_000).nullable().optional(),
  driverId: z.string().uuid(),
  vehicleId: z.string().uuid().nullable().optional().transform((v) => v ?? null),
  driverName: z.string().trim().min(1).max(120),
  driverPhone: optText,
  vehicleLabel: optText,
  departureTime: hhmm,
  arrivalTime: hhmm.nullable().optional().transform((v) => v ?? null),
  originLabel: z.string().trim().min(1).max(300),
  originLat: optNum,
  originLng: optNum,
  destinationLabel: z.string().trim().min(1).max(300),
  destinationLat: optNum,
  destinationLng: optNum,
  distanceKm: optNum,
  durationMin: optNum,
  routeGeometry: z.array(z.tuple([z.number(), z.number()])).max(20_000).nullable().optional().transform((v) => v ?? null),
  notes: optText,
  stops: z.array(stopSchema).max(60),
});

const date = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);

/** Saves missions; for a morning/afternoon plan it replaces that day's previous plan. */
export const saveMissions = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) =>
    z.object({ date, folderId: z.string().uuid().nullable().optional(), kind: z.enum(["morning", "afternoon", "mission"]), replacePlan: z.boolean(), missions: z.array(missionSchema).min(1).max(60) }).parse(input),
  )
  .handler(async ({ data, context }) => {
    const sb = context.supabase;
    await assertAdmin(sb, context.userId);
    for (const m of data.missions) folderDriver(data.folderId, m.driverId);
    if (data.replacePlan && data.kind !== "mission") {
      const del = await sb.from("missions").delete().eq("mission_date", data.date).eq("kind", data.kind);
      if (del.error) throw new Error("جایگزینی برنامه انجام نشد؛ دوباره تلاش کنید");
    }
    const ids: string[] = [];
    for (const m of data.missions) {
      const ins = await sb
        .from("missions")
        .insert({
          fee: m.fee ?? null,
          kind: data.kind,
          mission_date: data.date,
          departure_time: m.departureTime,
          arrival_time: m.arrivalTime,
          driver_id: m.driverId,
          vehicle_id: m.vehicleId,
          driver_name: m.driverName,
          driver_phone: m.driverPhone,
          vehicle_label: m.vehicleLabel,
          origin_label: m.originLabel,
          origin_lat: m.originLat,
          origin_lng: m.originLng,
          destination_label: m.destinationLabel,
          destination_lat: m.destinationLat,
          destination_lng: m.destinationLng,
          distance_km: m.distanceKm,
          duration_min: m.durationMin == null ? null : Math.round(m.durationMin),
          route_geometry: m.routeGeometry,
          notes: m.notes,
          created_by: context.userId,
        })
        .select("id")
        .single();
      if (ins.error) throw new Error("ثبت مأموریت انجام نشد؛ راننده و خودرو را بررسی کنید");
      ids.push(ins.data.id);
      if (m.stops.length) {
        const st = await sb.from("mission_stops").insert(
          m.stops.map((s, i) => ({
            mission_id: ins.data.id,
            seq: i + 1,
            employee_id: s.employeeId,
            flight_traveler_id: s.flightTravelerId,
            passenger_name: s.passengerName,
            passenger_phone: s.passengerPhone,
            address: s.address,
            lat: s.lat,
            lng: s.lng,
            eta: s.eta,
          })),
        );
        if (st.error) throw new Error("ثبت مسافران مأموریت انجام نشد؛ اطلاعات را بررسی کنید");
      }
    }
    return { ids };
  });

type SendResult = { ok: boolean; error?: string };

/** Provider hook. Kavenegar is wired; others are recorded until set up. */
async function sendViaProvider(provider: string | null, sender: string | null, to: string, body: string): Promise<SendResult | null> {
  const key = process.env["SMS_API_KEY"];
  if (!provider || !key) return null;
  if (provider === "kavenegar") {
    const url = `https://api.kavenegar.com/v1/${encodeURIComponent(key)}/sms/send.json?receptor=${to}&message=${encodeURIComponent(body)}${sender ? `&sender=${encodeURIComponent(sender)}` : ""}`;
    try {
      const res = await fetch(url, { method: "POST", signal: AbortSignal.timeout(15_000) });
      const text = await res.text();
      if (!res.ok) return { ok: false, error: `[${res.status}] ${text.slice(0, 300)}` };
      return { ok: true };
    } catch (err) {
      return { ok: false, error: err instanceof Error ? err.message : String(err) };
    }
  }
  return null;
}

export const sendMissionSms = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => z.object({ missionIds: z.array(z.string().uuid()).min(1).max(60), includePassengers: z.boolean().optional() }).parse(input))
  .handler(async ({ data, context }) => {
    const sb = context.supabase;
    await assertAdmin(sb, context.userId);
    const { data: settings } = await sb.from("company_settings").select("*").eq("id", 1).maybeSingle();
    const { data: missions, error } = await sb.from("missions").select("*, stops:mission_stops(*)").in("id", data.missionIds).is("deleted_at", null);
    if (error) throw new Error(error.message);
    const configured = Boolean(settings?.sms_enabled && settings.sms_provider && process.env["SMS_API_KEY"]);
    const includePassengers = data.includePassengers ?? Boolean(settings?.sms_notify_passengers);
    let sent = 0;
    let queued = 0;
    let failed = 0;
    let noPhone = 0;
    for (const m of missions ?? []) {
      const stops = [...(m.stops ?? [])].sort((a, b) => a.seq - b.seq);
      const sm = {
        kind: m.kind as MissionKind,
        date: m.mission_date,
        departureTime: m.departure_time,
        originLabel: m.origin_label,
        destinationLabel: m.destination_label,
        driverName: m.driver_name,
        driverPhone: m.driver_phone,
        vehicleLabel: m.vehicle_label,
        stops: stops.map((s) => ({ name: s.passenger_name, eta: s.eta, address: s.address })),
      };
      const outgoing: { name: string; phone: string | null; body: string }[] = [{ name: m.driver_name, phone: normalizeIranMobile(m.driver_phone), body: buildDriverSms(sm) }];
      if (includePassengers) {
        stops.forEach((s, i) => outgoing.push({ name: s.passenger_name, phone: normalizeIranMobile(s.passenger_phone), body: buildPassengerSms(sm, sm.stops[i]!) }));
      }
      for (const o of outgoing) {
        if (!o.phone) {
          noPhone++;
          continue;
        }
        const result = configured ? await sendViaProvider(settings!.sms_provider, settings!.sms_sender, o.phone, o.body) : null;
        const status = result == null ? "not_configured" : result.ok ? "sent" : "failed";
        if (status === "sent") sent++;
        else if (status === "failed") failed++;
        else queued++;
        await sb.from("sms_outbox").insert({
          mission_id: m.id,
          recipient_name: o.name,
          recipient_phone: o.phone,
          body: o.body,
          status,
          error: result && !result.ok ? result.error ?? null : null,
          sent_at: status === "sent" ? new Date().toISOString() : null,
        });
      }
      await sb.from("missions").update({ sms_sent_at: new Date().toISOString() }).eq("id", m.id);
    }
    return { sent, queued, failed, noPhone, configured };
  });
