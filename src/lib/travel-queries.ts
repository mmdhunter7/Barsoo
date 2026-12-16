import { queryOptions } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import type { Database } from "@/integrations/supabase/types";
import { searchTerm } from "@/lib/record-rules";
export type DriverDocument = Database["public"]["Tables"]["driver_documents"]["Row"];
export type FlightTraveler = Database["public"]["Tables"]["flight_travelers"]["Row"];
export const documentAlertsQuery = queryOptions({
  queryKey: ["document-alerts"], refetchInterval: 60000,
  queryFn: async () => {
    const { data, count, error } = await supabase.from("driver_document_alerts").select("*", { count: "exact" }).order("expires_on").limit(20);
    if (error) throw error;
    return { rows: data ?? [], total: count ?? 0 };
  },
});
export const documentsQuery = (driverId: string | null, search: string, page: number) => queryOptions({
  queryKey: ["driver-documents", driverId, search, page],
  queryFn: async () => {
    let q = supabase.from("driver_documents").select("*", { count: "exact" }).is("deleted_at", null).order("expires_on").order("id");
    if (driverId) q = q.eq("driver_id", driverId);
    const term = searchTerm(search);
    if (term) q = q.or(`document_type.ilike.%${term}%,document_number.ilike.%${term}%,notes.ilike.%${term}%`);
    const { data, count, error } = await q.range(page * 20, page * 20 + 19);
    if (error) throw error;
    return { rows: data ?? [], total: count ?? 0 };
  },
});
export const flightsQuery = (search: string, page: number, travelerId: string | null = null) => queryOptions({
  queryKey: ["flight-travelers", search, page, travelerId],
  queryFn: async () => {
    let q = supabase.from("flight_travelers").select("*", { count: "exact" }).is("deleted_at", null).order("created_at", { ascending: false }).order("id", { ascending: false });
    if (travelerId) q = q.eq("traveler_id", travelerId);
    const term = searchTerm(search);
    if (term) q = q.or(`full_name.ilike.%${term}%,phone.ilike.%${term}%,outbound_number.ilike.%${term}%,return_number.ilike.%${term}%,outbound_ticket.ilike.%${term}%,return_ticket.ilike.%${term}%`);
    const { data, count, error } = await q.range(page * 20, page * 20 + 19);
    if (error) throw error;
    return { rows: data ?? [], total: count ?? 0 };
  },
});

export const travelPeopleQuery = queryOptions({queryKey:["travel-people"],queryFn:async()=>{const {data,error}=await supabase.from("travel_people").select("*").is("deleted_at",null).order("full_name").limit(1000);if(error)throw error;return data ?? [];}});
