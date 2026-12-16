import { undoDelete } from "@/lib/deletion";
import { createFileRoute } from "@tanstack/react-router";
import { useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { useEffect, useState, type FormEvent } from "react";
import { BadgeCheck, Bus, Loader2, Pencil, Plus, Save, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { EmptyState, PageHeader } from "@/components/app/AppShell";
import { StatusBadge } from "@/components/app/ActiveToggle";
import { LicensePlate, LicensePlateInput } from "@/components/app/LicensePlate";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger } from "@/components/ui/alert-dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { driversQuery, vehiclesQuery, type Vehicle } from "@/lib/queries";
import { toEnDigits, toFaDigits } from "@/lib/fa";

export const Route = createFileRoute("/_authenticated/admin/vehicles")({
  head: () => ({ meta: [{ title: "خودروها · مدیر | برسو" }, { name: "description", content: "خودروها · مدیر در سامانهٔ حمل‌ونقل کارکنان مهندسی برسو." }, { property: "og:title", content: "خودروها · مدیر | برسو" }, { property: "og:description", content: "خودروها · مدیر در سامانهٔ حمل‌ونقل کارکنان مهندسی برسو." }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" }] }),
  loader: ({ context }) => Promise.all([context.queryClient.ensureQueryData(vehiclesQuery), context.queryClient.ensureQueryData(driversQuery)]),
  component: VehiclesPage,
});

function VehiclesPage() {
  const { data: vehicles } = useSuspenseQuery(vehiclesQuery);
  const { data: drivers } = useSuspenseQuery(driversQuery);
  const queryClient = useQueryClient();
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<Vehicle | null>(null);
  const [search, setSearch] = useState("");
  const driverOf = (id: string) => drivers.find((d) => d.vehicle_id === id)?.profile.full_name;
  const filtered = vehicles.filter((v) => [v.model, v.plate_number, v.color, driverOf(v.id)].some((s) => toEnDigits(s ?? "").includes(toEnDigits(search.trim()))));

  async function remove(v: Vehicle) {
    let error: Error | null = null;
    try { await undoDelete("vehicles", v.id, queryClient); } catch (e) { error = e instanceof Error ? e : new Error("حذف انجام نشد"); }
    if (error) return void toast.error(error.message);
    await Promise.all([queryClient.invalidateQueries({ queryKey: ["vehicles"] }), queryClient.invalidateQueries({ queryKey: ["drivers"] })]);
    toast.success("خودرو حذف شد");
  }

  return (
    <div>
      <PageHeader
        title="خودروها"
        description={`${toFaDigits(vehicles.length)} خودرو · ظرفیت کل ${toFaDigits(vehicles.filter((v) => v.is_active).reduce((s, v) => s + v.capacity, 0))} نفر`}
        actions={<Button variant="hero" onClick={() => { setEditing(null); setOpen(true); }}><Plus /> افزودن خودرو</Button>}
      />
      <Input aria-label="جستجوی خودروها" placeholder="جستجوی مدل، پلاک، رنگ یا راننده…" value={search} onChange={(e) => setSearch(e.target.value)} className="mb-4 max-w-md" />
      {vehicles.length === 0 ? (
        <EmptyState icon={Bus} title="هنوز خودرویی ثبت نشده" text="خودروها را با پلاک و ظرفیت ثبت کنید تا بتوانید آن‌ها را به رانندگان اختصاص دهید." action={<Button variant="hero" onClick={() => setOpen(true)}><Plus /> افزودن خودرو</Button>} />
      ) : (
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {filtered.map((v) => (
            <article key={v.id} className="rounded-2xl border bg-card p-4 shadow-soft">
              <div className="flex items-center gap-3">
                <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-accent"><Bus className="h-4 w-4 text-primary" /></span>
                <h3 className="min-w-0 flex-1 truncate text-sm font-bold">{v.model}</h3>
                <StatusBadge active={v.is_active} />
              </div>
               <div className="mt-4"><LicensePlate value={v.plate_number} /></div>
               {driverOf(v.id) ? <div className="driver-stamp mt-3"><BadgeCheck className="h-5 w-5 shrink-0 text-primary" /><div className="min-w-0"><div className="text-[10px] text-muted-foreground">تخصیص‌یافته به</div><strong className="block break-words text-sm">{driverOf(v.id)}</strong></div></div> : <div className="mt-3 rounded-md border border-dashed p-3 text-center text-xs text-muted-foreground">بدون راننده</div>}
              <dl className="mt-3 space-y-1 text-xs text-muted-foreground">
                <div>ظرفیت: <b className="text-foreground">{toFaDigits(v.capacity)} نفر</b></div>
                {v.color ? <div>رنگ: <b className="text-foreground">{v.color}</b></div> : null}
              </dl>
              <div className="mt-3 flex items-center gap-2 border-t pt-3">
                <Button variant="soft" size="sm" className="flex-1" onClick={() => { setEditing(v); setOpen(true); }}><Pencil /> ویرایش</Button>
                <AlertDialog>
                  <AlertDialogTrigger asChild>
                    <Button variant="ghost" size="icon" className="h-8 w-8 hover:bg-destructive/10" aria-label="حذف"><Trash2 className="text-destructive" /></Button>
                  </AlertDialogTrigger>
                  <AlertDialogContent dir="rtl">
                    <AlertDialogHeader className="text-right sm:text-right">
                      <AlertDialogTitle>حذف خودرو؟</AlertDialogTitle>
                      <AlertDialogDescription>خودروی {v.model} با پلاک {toFaDigits(v.plate_number)} حذف و از راننده‌اش جدا می‌شود.</AlertDialogDescription>
                    </AlertDialogHeader>
                    <AlertDialogFooter className="gap-2">
                      <AlertDialogCancel>انصراف</AlertDialogCancel>
                      <AlertDialogAction onClick={() => remove(v)}>حذف</AlertDialogAction>
                    </AlertDialogFooter>
                  </AlertDialogContent>
                </AlertDialog>
              </div>
            </article>
          ))}
        </div>
      )}
      <VehicleDialog open={open} onOpenChange={setOpen} vehicle={editing} />
    </div>
  );
}

function VehicleDialog({ open, onOpenChange, vehicle }: { open: boolean; onOpenChange: (o: boolean) => void; vehicle: Vehicle | null }) {
  const queryClient = useQueryClient();
  const [f, setF] = useState({ plate: "", model: "", color: "", capacity: "4", active: true, notes: "" });
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    setF(vehicle ? { plate: vehicle.plate_number, model: vehicle.model, color: vehicle.color ?? "", capacity: String(vehicle.capacity), active: vehicle.is_active, notes: vehicle.notes ?? "" } : { plate: "", model: "", color: "", capacity: "4", active: true, notes: "" });
  }, [open, vehicle]);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    const capacity = Number(toEnDigits(f.capacity));
    if (!Number.isInteger(capacity) || capacity < 1 || capacity > 59) return void toast.error("ظرفیت باید عددی بین ۱ تا ۵۹ باشد");
    setSaving(true);
    const row = { plate_number: f.plate.trim(), model: f.model.trim(), color: f.color.trim() || null, capacity, is_active: f.active, notes: f.notes.trim() || null };
    const { error } = vehicle ? await supabase.from("vehicles").update(row).eq("id", vehicle.id) : await supabase.from("vehicles").insert(row);
    setSaving(false);
    if (error) return void toast.error(/duplicate|unique/i.test(error.message) ? "این پلاک قبلاً ثبت شده است" : error.message);
    await Promise.all([queryClient.invalidateQueries({ queryKey: ["vehicles"] }), queryClient.invalidateQueries({ queryKey: ["drivers"] })]);
    toast.success(vehicle ? "خودرو به‌روز شد" : "خودرو ثبت شد");
    onOpenChange(false);
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent dir="rtl">
        <DialogHeader className="text-right sm:text-right"><DialogTitle>{vehicle ? "ویرایش خودرو" : "افزودن خودرو"}</DialogTitle></DialogHeader>
        <form onSubmit={onSubmit} className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-2"><Label>مدل خودرو *</Label><Input value={f.model} onChange={(e) => setF({ ...f, model: e.target.value })} placeholder="ون هایس" required /></div>
           <div className="space-y-2 sm:col-span-2"><Label>شماره پلاک *</Label><LicensePlateInput value={f.plate} onChange={(plate) => setF({ ...f, plate })} /></div>
          <div className="space-y-2"><Label>ظرفیت مسافر *</Label><Input inputMode="numeric" dir="ltr" className="text-left" value={f.capacity} onChange={(e) => setF({ ...f, capacity: e.target.value })} required /></div>
          <div className="space-y-2"><Label>رنگ</Label><Input value={f.color} onChange={(e) => setF({ ...f, color: e.target.value })} /></div>
          <div className="space-y-2 sm:col-span-2"><Label>یادداشت</Label><Input value={f.notes} onChange={(e) => setF({ ...f, notes: e.target.value })} /></div>
          <label className="flex items-center gap-3 sm:col-span-2"><Switch dir="ltr" checked={f.active} onCheckedChange={(v) => setF({ ...f, active: v })} /> خودرو فعال است</label>
          <div className="flex justify-end gap-2 sm:col-span-2">
            <Button type="button" variant="ghost" onClick={() => onOpenChange(false)}>انصراف</Button>
            <Button type="submit" variant="hero" disabled={saving}>{saving ? <Loader2 className="animate-spin" /> : <Save />} ذخیره</Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
