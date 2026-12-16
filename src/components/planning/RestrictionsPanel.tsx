import { undoDelete } from "@/lib/deletion";
import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Ban, ChevronDown, Loader2, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import type { DriverWithRefs, EmployeeWithRefs, RideRestriction } from "@/lib/queries";
import { toFaDigits } from "@/lib/fa";

type Props = {
  restrictions: RideRestriction[];
  drivers: DriverWithRefs[];
  employees: EmployeeWithRefs[];
  onChanged: () => void;
};

/** "This passenger must not ride with this driver/vehicle" rules; any number of them. */
export function RestrictionsPanel({ restrictions, drivers, employees, onChanged }: Props) {
  const queryClient = useQueryClient();
  const [employeeId, setEmployeeId] = useState("");
  const [driverId, setDriverId] = useState("");
  const [busy, setBusy] = useState<string | null>(null);

  const driverLabel = (id: string) => {
    const d = drivers.find((x) => x.id === id);
    if (!d) return "رانندهٔ حذف‌شده";
    return d.vehicle ? `${d.profile.full_name} (${d.vehicle.model})` : d.profile.full_name;
  };
  const employeeLabel = (id: string) => employees.find((x) => x.id === id)?.profile.full_name ?? "کارمند حذف‌شده";
  const exists = restrictions.some((r) => r.driver_id === driverId && r.employee_id === employeeId);

  async function refresh() {
    await queryClient.invalidateQueries({ queryKey: ["ride-restrictions"] });
    onChanged();
  }

  async function add() {
    if (!employeeId || !driverId) return void toast.error("مسافر و راننده را انتخاب کنید");
    if (exists) return void toast.error("این محدودیت قبلاً ثبت شده است");
    setBusy("add");
    const { error } = await supabase.from("ride_restrictions").insert({ driver_id: driverId, employee_id: employeeId });
    setBusy(null);
    if (error) return void toast.error("ثبت محدودیت ناموفق بود");
    setDriverId("");
    toast.success("محدودیت ثبت شد؛ چینش را دوباره اجرا کنید");
    await refresh();
  }

  async function remove(id: string) {
    setBusy(id);
    let error: Error | null = null;
    try { await undoDelete("ride_restrictions", id, queryClient); } catch (e) { error = e instanceof Error ? e : new Error("حذف انجام نشد"); }
    setBusy(null);
    if (error) return void toast.error("حذف محدودیت ناموفق بود");
    await refresh();
  }

  return (
    <Collapsible className="mt-3 rounded-2xl border" defaultOpen={restrictions.length > 0}>
      <CollapsibleTrigger className="group flex w-full items-center justify-between gap-2 px-4 py-3 text-sm">
        <span className="flex items-center gap-2 font-bold">
          <Ban className="h-4 w-4 text-destructive" /> محدودیت همسفری (چه کسی با کدام راننده نرود)
        </span>
        <span className="flex items-center gap-2 text-muted-foreground">
          {toFaDigits(restrictions.length)} مورد
          <ChevronDown className="h-4 w-4 transition group-data-[state=open]:rotate-180" />
        </span>
      </CollapsibleTrigger>
      <CollapsibleContent>
        <div className="space-y-3 border-t p-4">
          <p className="text-xs leading-6 text-muted-foreground">
            هر تعداد محدودیت که بخواهید ثبت کنید. چینش هوشمند هیچ‌وقت این مسافر را در خودروی آن راننده قرار نمی‌دهد و بهترین مسیر را با رعایت همین
            محدودیت‌ها پیدا می‌کند.
          </p>
          <div className="grid gap-2 sm:grid-cols-[1fr_1fr_auto]">
            <Select value={employeeId} onValueChange={setEmployeeId}>
              <SelectTrigger aria-label="مسافر">
                <SelectValue placeholder="مسافر / مهندس" />
              </SelectTrigger>
              <SelectContent dir="rtl">
                {employees.map((e) => (
                  <SelectItem key={e.id} value={e.id}>
                    {e.profile.full_name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Select value={driverId} onValueChange={setDriverId}>
              <SelectTrigger aria-label="راننده و خودرو">
                <SelectValue placeholder="با این راننده / خودرو نرود" />
              </SelectTrigger>
              <SelectContent dir="rtl">
                {drivers.map((d) => (
                  <SelectItem key={d.id} value={d.id}>
                    {driverLabel(d.id)}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Button onClick={add} disabled={busy !== null}>
              {busy === "add" ? <Loader2 className="animate-spin" /> : <Plus />} افزودن
            </Button>
          </div>
          {restrictions.length ? (
            <ul className="space-y-1.5">
              {restrictions.map((r) => (
                <li key={r.id} className="flex items-center justify-between gap-2 rounded-xl bg-destructive/5 px-3 py-2 text-sm">
                  <span className="min-w-0">
                    <b>{employeeLabel(r.employee_id)}</b> با <b>{driverLabel(r.driver_id)}</b> نرود
                  </span>
                  <button onClick={() => remove(r.id)} disabled={busy !== null} className="shrink-0 text-muted-foreground hover:text-destructive" aria-label="حذف محدودیت">
                    {busy === r.id ? <Loader2 className="h-4 w-4 animate-spin" /> : <Trash2 className="h-4 w-4" />}
                  </button>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-xs text-muted-foreground">هنوز محدودیتی ثبت نشده است.</p>
          )}
        </div>
      </CollapsibleContent>
    </Collapsible>
  );
}
