import { undoDelete } from "@/lib/deletion";
import { useState, type FormEvent } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Check, Loader2, Pencil } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { ConfirmDelete } from "@/components/app/ConfirmDelete";
import { JalaliDatePicker } from "@/components/app/JalaliDatePicker";
import { standbyHistoryQuery, type DriverWithRefs, type StandbyRecord } from "@/lib/queries";
import { submitStandby, updateStandby } from "@/lib/standby.functions";
import { type HistoryFilter } from "@/lib/history";
import { formatJalali, formatToman, toFaDigits } from "@/lib/fa";
import { readError } from "@/lib/errors";

export function StandbyForm({ drivers, defaultDate, defaultDriverId = "", row, onSaved }: { drivers: DriverWithRefs[]; defaultDate: string; defaultDriverId?: string; row?: StandbyRecord; onSaved: (date: string) => Promise<void> }) {
  const [driverId, setDriverId] = useState(row?.driver_id ?? defaultDriverId);
  const [date, setDate] = useState(row?.duty_date ?? defaultDate);
  const [notes, setNotes] = useState(row?.notes ?? "");
  const [busy, setBusy] = useState(false);
  const submit = useServerFn(submitStandby);
  const update = useServerFn(updateStandby);
  async function save(e: FormEvent) {
    e.preventDefault();
    if (!date || !driverId) return;
    setBusy(true);
    try {
      if (row) await update({ data: { id: row.id, driverId, date, notes } });
      else await submit({ data: { driverId, folderId: defaultDriverId || null, date, notes } });
      await onSaved(date);
      toast.success(row ? "سابقه ویرایش شد" : "در اختیار ثبت شد");
    } catch (error) { toast.error(readError(error)); }
    finally { setBusy(false); }
  }
  return <form onSubmit={save} className="space-y-4">
    <div className="space-y-2"><Label htmlFor="standby-driver">راننده</Label><select id="standby-driver" disabled={Boolean(defaultDriverId || row)} required value={driverId} onChange={(e) => setDriverId(e.target.value)} className="h-11 w-full rounded-lg border border-input bg-background px-3 text-sm"><option value="">انتخاب کنید…</option>{row && !drivers.some((d) => d.id === row.driver_id) ? <option value={row.driver_id}>{row.driver_name}</option> : null}{drivers.filter((d) => d.profile.is_active || d.id === row?.driver_id).map((d) => <option key={d.id} value={d.id}>{d.profile.full_name}</option>)}</select></div>
    <div className="space-y-2"><Label htmlFor="standby-date">تاریخ در اختیار</Label><JalaliDatePicker id="standby-date" required value={date} onChange={setDate} /></div>
    <div className="space-y-2"><Label htmlFor="standby-notes">توضیحات</Label><Textarea id="standby-notes" maxLength={500} value={notes} onChange={(e) => setNotes(e.target.value)} /></div>
    <Button type="submit" variant="hero" className="w-full" disabled={busy || !date || !driverId}>{busy ? <Loader2 className="animate-spin" /> : <Check />} {row ? "ذخیره تغییرات" : "ثبت در اختیار"}</Button>
  </form>;
}

export function StandbyRow({ row, drivers }: { row: StandbyRecord; drivers: DriverWithRefs[] }) {
  const [open, setOpen] = useState(false);
  const client = useQueryClient();
  const refresh = () => client.invalidateQueries({ queryKey: ["standby-history"] });
  return <article className="flex flex-wrap items-center justify-between gap-4 rounded-lg border bg-card p-4">
    <div className="min-w-0 space-y-1"><h3 className="font-bold">{row.driver_name}</h3><p className="text-sm text-muted-foreground">{formatJalali(`${row.duty_date}T12:00:00Z`)}{row.vehicle_label ? ` · ${toFaDigits(row.vehicle_label)}` : ""}</p>{row.notes ? <p className="break-words text-sm">{row.notes}</p> : null}<p className="text-xs font-bold text-primary">حق در اختیاری: {row.fee == null ? "مبلغ ثبت نشده" : formatToman(row.fee)}</p></div>
    <div className="flex items-center gap-2"><Button variant="outline" size="icon" aria-label="ویرایش در اختیار" onClick={() => setOpen(true)}><Pencil className="h-4 w-4" /></Button><ConfirmDelete title="حذف سابقهٔ در اختیار؟" description={`سابقهٔ ${row.driver_name} حذف می‌شود.`} onConfirm={async () => { try { await undoDelete("standby_records", row.id, client); await refresh(); toast.success("سابقه حذف شد"); } catch (error) { toast.error(readError(error)); } }} /></div>
    <Dialog open={open} onOpenChange={setOpen}><DialogContent dir="rtl"><DialogHeader className="text-right sm:text-right"><DialogTitle>ویرایش در اختیار</DialogTitle><DialogDescription>{row.driver_name}</DialogDescription></DialogHeader>{open ? <StandbyForm row={row} drivers={drivers} defaultDate={row.duty_date} onSaved={async () => { await refresh(); setOpen(false); }} /> : null}</DialogContent></Dialog>
  </article>;
}

export function StandbyHistory({ filter, drivers, previous, next }: { filter: HistoryFilter; drivers: DriverWithRefs[]; previous: (() => void) | null; next: (cursor: { date: string; id: string }) => void }) {
  const records = useQuery(standbyHistoryQuery(filter));
  if (records.isLoading) return <Loader2 className="mx-auto animate-spin text-primary" />;
  if (records.error) return <p role="alert" className="text-destructive">{readError(records.error)}</p>;
  return <div className="space-y-4">{records.data?.rows.length ? records.data.rows.map((row) => <StandbyRow key={row.id} row={row} drivers={drivers} />) : <p className="py-12 text-center text-muted-foreground">در این بازه سابقهٔ در اختیار ثبت نشده است.</p>}<div className="flex gap-2"><Button variant="outline" disabled={!previous} onClick={() => previous?.()}>صفحهٔ قبل</Button><Button variant="outline" disabled={!records.data?.next} onClick={() => { if (records.data?.next) next(records.data.next); }}>صفحهٔ بعد</Button></div></div>;
}
