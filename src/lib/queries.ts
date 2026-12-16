import { queryOptions } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import type { AppRole } from "@/lib/fa";
import type { Database } from "@/integrations/supabase/types";
import { historyFilterSchema, historyPage, HISTORY_PAGE_SIZE, type HistoryFilter } from "@/lib/history";
import { searchTerm } from "@/lib/record-rules";

export type Profile = Database["public"]["Tables"]["profiles"]["Row"];
export type Vehicle = Database["public"]["Tables"]["vehicles"]["Row"];
export type DriverRow = Database["public"]["Tables"]["drivers"]["Row"];
export type EmployeeRow = Database["public"]["Tables"]["employees"]["Row"];
export type CompanySettings = Database["public"]["Tables"]["company_settings"]["Row"];

export type Me = { id: string; profile: Profile; role: AppRole };

const ROLE_PRIORITY: AppRole[] = ["admin", "driver", "employee"];

export const meQuery = queryOptions({
  queryKey: ["me"],
  staleTime: 60_000,
  queryFn: async (): Promise<Me | null> => {
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return null;
    const [{ data: profile }, { data: roles }] = await Promise.all([
      supabase.from("profiles").select("*").eq("id", user.id).maybeSingle(),
      supabase.from("user_roles").select("role").eq("user_id", user.id),
    ]);
    if (!profile || !profile.is_active || profile.deleted_at) return null;
    const owned = new Set((roles ?? []).map((r) => r.role));
    const role = ROLE_PRIORITY.find((r) => owned.has(r));
    if (!role) return null;
    return { id: user.id, profile, role };
  },
});

export type DriverWithRefs = DriverRow & { profile: Profile; vehicle: Vehicle | null };
export type EmployeeWithRefs = EmployeeRow & { profile: Profile };

export const driversQuery = queryOptions({
  queryKey: ["drivers"],
  queryFn: async (): Promise<DriverWithRefs[]> => {
    const { data, error } = await supabase
      .from("drivers")
      .select("*, profile:profiles!inner(*), vehicle:vehicles(*)")
      .is("profile.deleted_at", null)
      .order("created_at", { ascending: true });
    if (error) throw error;
    return (data ?? []) as unknown as DriverWithRefs[];
  },
});

export const employeesQuery = queryOptions({
  queryKey: ["employees"],
  queryFn: async (): Promise<EmployeeWithRefs[]> => {
    const { data, error } = await supabase
      .from("employees")
      .select("*, profile:profiles!inner(*)")
      .is("profile.deleted_at", null)
      .order("created_at", { ascending: true });
    if (error) throw error;
    return (data ?? []) as unknown as EmployeeWithRefs[];
  },
});

export const vehiclesQuery = queryOptions({
  queryKey: ["vehicles"],
  queryFn: async (): Promise<Vehicle[]> => {
    const { data, error } = await supabase.from("vehicles").select("*").is("deleted_at", null).order("created_at", { ascending: true });
    if (error) throw error;
    return data ?? [];
  },
});

export const settingsQuery = queryOptions({
  queryKey: ["company-settings"],
  queryFn: async (): Promise<CompanySettings | null> => {
    const { data, error } = await supabase.from("company_settings").select("*").eq("id", 1).maybeSingle();
    if (error) throw error;
    return data;
  },
});

export const myDriverQuery = (id: string) =>
  queryOptions({
    queryKey: ["my-driver", id],
    queryFn: async () => {
      const { data, error } = await supabase.from("drivers").select("*, vehicle:vehicles(*)").eq("id", id).maybeSingle();
      if (error) throw error;
      return data as (DriverRow & { vehicle: Vehicle | null }) | null;
    },
  });

export const myEmployeeQuery = (id: string) =>
  queryOptions({
    queryKey: ["my-employee", id],
    queryFn: async () => {
      const { data, error } = await supabase.from("employees").select("*").eq("id", id).maybeSingle();
      if (error) throw error;
      return data;
    },
  });

export type Mission = Database["public"]["Tables"]["missions"]["Row"];
export type MissionStop = Database["public"]["Tables"]["mission_stops"]["Row"];
export type MissionWithStops = Mission & { stops: MissionStop[] };
export type RewardRow = Database["public"]["Tables"]["rewards_penalties"]["Row"];
export type MessageRow = Database["public"]["Tables"]["messages"]["Row"];
export type SmsRow = Database["public"]["Tables"]["sms_outbox"]["Row"];

function sortStops(rows: MissionWithStops[]): MissionWithStops[] {
  return rows.map((m) => ({ ...m, stops: [...(m.stops ?? [])].sort((a, b) => a.seq - b.seq) }));
}

/** Missions on a day. RLS limits a driver to their own and an employee to the ones they ride in. */
export const missionsByDateQuery = (date: string) =>
  queryOptions({
    queryKey: ["missions", date],
    queryFn: async (): Promise<MissionWithStops[]> => {
      const { data, error } = await supabase
        .from("missions")
        .select("*, stops:mission_stops(*)").is("deleted_at", null)
        .eq("mission_date", date)
        .order("departure_time", { ascending: true });
      if (error) throw error;
      return sortStops((data ?? []) as MissionWithStops[]);
    },
  });

export const upcomingMissionsQuery = (from: string) =>
  queryOptions({
    queryKey: ["missions", "upcoming", from],
    queryFn: async (): Promise<MissionWithStops[]> => {
      const { data, error } = await supabase
        .from("missions")
        .select("*, stops:mission_stops(*)").is("deleted_at", null)
        .gte("mission_date", from)
        .order("mission_date", { ascending: true })
        .order("departure_time", { ascending: true })
        .limit(30);
      if (error) throw error;
      return sortStops((data ?? []) as MissionWithStops[]);
    },
  });

/** Rewards of everyone plus (for non-admins) only their own penalties — enforced by RLS. */
export const rewardsQuery = queryOptions({
  queryKey: ["rewards"],
  queryFn: async (): Promise<RewardRow[]> => {
    const { data, error } = await supabase.from("rewards_penalties").select("*").is("deleted_at", null).order("occurred_on", { ascending: false }).order("created_at", { ascending: false }).limit(300);
    if (error) throw error;
    return data ?? [];
  },
});

export const messagesQuery = queryOptions({
  queryKey: ["messages"],
  refetchInterval: 30_000,
  queryFn: async (): Promise<MessageRow[]> => {
    const { data, error } = await supabase.from("messages").select("*").is("deleted_at", null).order("created_at", { ascending: false }).limit(300);
    if (error) throw error;
    return data ?? [];
  },
});

export const unreadMessagesQuery = queryOptions({
  queryKey: ["messages", "unread-count"],
  refetchInterval: 30_000,
  queryFn: async (): Promise<number> => {
    const { count, error } = await supabase.from("messages").select("id", { count: "exact", head: true }).is("deleted_at", null).is("read_at", null);
    if (error) throw error;
    return count ?? 0;
  },
});

export const smsOutboxQuery = queryOptions({
  queryKey: ["sms-outbox"],
  queryFn: async (): Promise<SmsRow[]> => {
    const { data, error } = await supabase.from("sms_outbox").select("*").is("deleted_at", null).order("created_at", { ascending: false }).limit(200);
    if (error) throw error;
    return data ?? [];
  },
});

export type RideRestriction = Database["public"]["Tables"]["ride_restrictions"]["Row"];

/** Co-travel restrictions (driver × passenger) used by smart assignment. Admin-only through RLS. */
export const restrictionsQuery = queryOptions({
  queryKey: ["ride-restrictions"],
  queryFn: async (): Promise<RideRestriction[]> => {
    const { data, error } = await supabase.from("ride_restrictions").select("*").is("deleted_at", null).order("created_at", { ascending: true });
    if (error) throw error;
    return data ?? [];
  },
});

export type StandbyRecord = Database["public"]["Tables"]["standby_records"]["Row"];

export const historyFoldersQuery = (kind: "mission" | "standby") => queryOptions({
  queryKey: [kind === "mission" ? "missions" : "standby-history", "folders"],
  queryFn: async () => {
    const { data, error } = await supabase.from(kind === "mission" ? "mission_driver_folders" : "standby_driver_folders").select("*").order("driver_name");
    if (error) throw error;
    return data ?? [];
  },
});

export const historyTotalQuery = (kind: "mission" | "standby", driverId: string | null = null) => queryOptions({
  queryKey: [kind === "mission" ? "missions" : "standby-history", "total", driverId],
  queryFn: async () => {
    let q = kind === "mission" ? supabase.from("missions").select("id", { count: "exact", head: true }).is("deleted_at", null).eq("kind", "mission") : supabase.from("standby_records").select("id", { count: "exact", head: true });
    if (driverId) q = q.eq("driver_id", driverId);
    const { count, error } = await q;
    if (error) throw error;
    return count ?? 0;
  },
});

export const missionHistoryQuery = (filter: HistoryFilter) => queryOptions({
  queryKey: ["missions", "history", "mission-only", filter],
  queryFn: async () => {
    const f = historyFilterSchema.parse(filter);
    let q = supabase.from("missions").select("*, stops:mission_stops(*)").is("deleted_at", null)
      .eq("kind", "mission")
      .gte("mission_date", f.from).lte("mission_date", f.to)
      .order("mission_date", { ascending: false }).order("id", { ascending: false });
    if (f.driverId) q = q.eq("driver_id", f.driverId);
    const term = searchTerm(f.search);
    if (term) q = q.or(`origin_label.ilike.%${term}%,destination_label.ilike.%${term}%,notes.ilike.%${term}%`);
    if (f.cursor) q = q.or(`mission_date.lt.${f.cursor.date},and(mission_date.eq.${f.cursor.date},id.lt.${f.cursor.id})`);
    q = q.limit(HISTORY_PAGE_SIZE + 1);
    const { data, error } = await q;
    if (error) throw error;
    return historyPage(sortStops((data ?? []) as MissionWithStops[]), (r) => r.mission_date);
  },
});

export const standbyHistoryQuery = (filter: HistoryFilter) => queryOptions({
  queryKey: ["standby-history", filter],
  queryFn: async () => {
    const f = historyFilterSchema.parse(filter);
    let q = supabase.from("standby_records").select("*").is("deleted_at", null)
      .gte("duty_date", f.from).lte("duty_date", f.to)
      .order("duty_date", { ascending: false }).order("id", { ascending: false });
    if (f.driverId) q = q.eq("driver_id", f.driverId);
    const term = searchTerm(f.search);
    if (term) q = q.or(`notes.ilike.%${term}%,vehicle_label.ilike.%${term}%`);
    if (f.cursor) q = q.or(`duty_date.lt.${f.cursor.date},and(duty_date.eq.${f.cursor.date},id.lt.${f.cursor.id})`);
    q = q.limit(HISTORY_PAGE_SIZE + 1);
    const { data, error } = await q;
    if (error) throw error;
    return historyPage(data ?? [], (r) => r.duty_date);
  },
});
