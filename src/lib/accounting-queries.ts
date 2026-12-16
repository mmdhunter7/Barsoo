import { queryOptions } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { jalaliMonthRange, type PayrollMission, type PayrollStandby } from "@/lib/accounting";

export const accountingRateQuery = queryOptions({
  queryKey: ["accounting-rate"],
  queryFn: async () => {
    const { data, error } = await supabase.from("accounting_rates").select("standby_fee, updated_at").eq("id", 1).maybeSingle();
    if (error) throw error;
    return data;
  },
});

export const driverPayrollQuery = (driverId: string, month: string) =>
  queryOptions({
    queryKey: ["driver-payroll", driverId, month],
    queryFn: async () => {
      const range = jalaliMonthRange(month);
      const [missionsResult, standbyResult, statementResult] = await Promise.all([
        supabase
          .from("missions")
          .select("id, mission_date, origin_label, destination_label, fee")
          .eq("driver_id", driverId)
          .eq("kind", "mission")
          .gte("mission_date", range.from)
          .lte("mission_date", range.to)
          .is("deleted_at", null)
          .order("mission_date")
          .limit(1000),
        supabase
          .from("standby_records")
          .select("id, duty_date, notes, fee")
          .eq("driver_id", driverId)
          .gte("duty_date", range.from)
          .lte("duty_date", range.to)
          .is("deleted_at", null)
          .order("duty_date")
          .limit(1000),
        supabase
          .from("payroll_statements")
          .select("id, created_at, payload")
          .eq("driver_id", driverId)
          .eq("month", month)
          .is("deleted_at", null)
          .maybeSingle(),
      ]);
      if (missionsResult.error) throw missionsResult.error;
      if (standbyResult.error) throw standbyResult.error;
      if (statementResult.error) throw statementResult.error;
      return {
        missions: (missionsResult.data ?? []) as PayrollMission[],
        standby: (standbyResult.data ?? []) as PayrollStandby[],
        statement: statementResult.data,
      };
    },
  });
