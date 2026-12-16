import { createFileRoute } from "@tanstack/react-router";
import { useQuery, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { useState, type FormEvent } from "react";
import { Plus, Pencil, ShieldCheck, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { PageHeader, EmptyState } from "@/components/app/AppShell";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { ConfirmDelete } from "@/components/app/ConfirmDelete";
import { JalaliDatePicker } from "@/components/app/JalaliDatePicker";
import { driversQuery } from "@/lib/queries";
import { documentsQuery, documentAlertsQuery, type DriverDocument } from "@/lib/travel-queries";
import { expiryState } from "@/lib/record-rules";
import { iranToday } from "@/lib/time";
import { formatJalali, toFaDigits, toEnDigits } from "@/lib/fa";
import { readError } from "@/lib/errors";
export const Route = createFileRoute("/_authenticated/admin/documents")({
  head: () => ({ meta: [{ title: "بیمه و مدارک رانندگان | برسو" }, { name: "description", content: "ثبت بیمه، گواهینامه و مدارک ضروری رانندگان با هشدار پیش از انقضا." }, { property: "og:title", content: "بیمه و مدارک رانندگان | برسو" }, { property: "og:description", content: "مدیریت مدارک و هشدارهای انقضای رانندگان برسو." }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" }] }),
  loader: ({ context }) => context.queryClient.ensureQueryData(driversQuery), component: DocumentsPage,
});
function DocumentsPage() {
  const { data: drivers } = useSuspenseQuery(driversQuery);
  const client = useQueryClient();
  const [driverId, setDriverId] = useState("");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(0);
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<DriverDocument | null>(null);
  const records = useQuery(documentsQuery(driverId || null, search, page));
  const alerts = useQuery(documentAlertsQuery);
  const refresh = () => Promise.all([client.invalidateQueries({ queryKey: ["driver-documents"] }), client.invalidateQueries({ queryKey: ["document-alerts"] })]);
  return <div><PageHeader title="بیمه و مدارک رانندگان" description={`${records.data ? toFaDigits(records.data.total) : "…"} مدرک ثبت‌شده`} actions={<Button variant="hero" onClick={() => { setEditing(null); setOpen(true); }}><Plus /> ثبت مدرک</Button>} />
    {alerts.data?.total ? <div role="status" className="mb-5 flex items-center gap-3 border-r-4 border-warning bg-warning/15 p-4 text-sm"><ShieldCheck className="h-5 w-5 shrink-0" /><span><strong>{toFaDigits(alerts.data.total)} مدرک</strong> منقضی شده یا نزدیک به انقضا است.</span></div> : null}
    <div className="mb-5 grid gap-3 sm:grid-cols-2"><Input aria-label="جستجوی مدارک" placeholder="جستجوی نوع مدرک، شماره یا توضیحات…" value={search} maxLength={100} onChange={(e) => { setSearch(e.target.value); setPage(0); }} /><select aria-label="فیلتر راننده مدارک" className="h-10 rounded-lg border border-input bg-background px-3 text-sm" value={driverId} onChange={(e) => { setDriverId(e.target.value); setPage(0); }}><option value="">همه رانندگان</option>{drivers.map((d) => <option key={d.id} value={d.id}>{d.profile.full_name}</option>)}</select></div>
    {records.error ? <p role="alert" className="text-destructive">{readError(records.error)}</p> : records.isLoading ? <Loader2 className="animate-spin" /> : records.data?.rows.length ? <div className="grid gap-3 md:grid-cols-2">{records.data.rows.map((r) => {
      const state = expiryState(r.expires_on, r.warning_days, iranToday());
      return <article key={r.id} data-record-id={r.id} className="rounded-lg border bg-card p-4"><div className="flex flex-wrap items-start justify-between gap-2"><div><h3 className="font-bold">{r.document_type}</h3><p className="mt-1 text-sm text-muted-foreground">{drivers.find((d) => d.id === r.driver_id)?.profile.full_name ?? "راننده"}</p></div><span className={`rounded px-2 py-1 text-xs ${state.status === "expired" ? "bg-destructive/10 text-destructive" : state.status === "warning" ? "bg-warning/20 text-warning-foreground" : "bg-success/10 text-success"}`}>{state.status === "expired" ? "منقضی شده" : state.status === "warning" ? `${toFaDigits(state.days)} روز تا انقضا` : "معتبر"}</span></div><dl className="mt-4 grid grid-cols-2 gap-3 text-sm"><div><dt className="text-xs text-muted-foreground">شماره مدرک / بیمه‌نامه</dt><dd className="break-words">{toFaDigits(r.document_number) || "—"}</dd></div><div><dt className="text-xs text-muted-foreground">تاریخ انقضا</dt><dd>{formatJalali(`${r.expires_on}T12:00:00Z`)}</dd></div><div><dt className="text-xs text-muted-foreground">هشدار از</dt><dd>{toFaDigits(r.warning_days)} روز قبل</dd></div></dl>{r.notes ? <p className="mt-3 break-words text-sm">{r.notes}</p> : null}<div className="mt-4 flex justify-end gap-2 border-t pt-3"><Button variant="outline" size="icon" aria-label="ویرایش مدرک" onClick={() => { setEditing(r); setOpen(true); }}><Pencil className="h-4 w-4" /></Button><ConfirmDelete title="حذف مدرک؟" description={r.document_type} onConfirm={async () => { const { error } = await supabase.from("driver_documents").delete().eq("id", r.id); if (error) throw error; await refresh(); toast.success("مدرک حذف شد"); }} /></div></article>;
    })}</div> : <EmptyState icon={ShieldCheck} title="مدرکی پیدا نشد" text="" />}
    <div className="mt-5 flex gap-2"><Button variant="outline" disabled={!page} onClick={() => setPage((p) => p - 1)}>صفحه قبل</Button><Button variant="outline" disabled={(page + 1) * 20 >= (records.data?.total ?? 0)} onClick={() => setPage((p) => p + 1)}>صفحه بعد</Button></div>
    <Dialog open={open} onOpenChange={setOpen}><DialogContent dir="rtl" className="max-h-[90vh] overflow-y-auto"><DialogHeader className="text-right sm:text-right"><DialogTitle>{editing ? "ویرایش مدرک" : "ثبت مدرک راننده"}</DialogTitle><DialogDescription>بیمه و مدارک ضروری</DialogDescription></DialogHeader>{open ? <DocumentForm key={editing?.id ?? "new"} row={editing} defaultDriverId={driverId} drivers={drivers.map((d) => ({ id: d.id, name: d.profile.full_name }))} onSaved={async () => { await refresh(); setOpen(false); }} /> : null}</DialogContent></Dialog>
  </div>;
}
function DocumentForm({ row, defaultDriverId, drivers, onSaved }: { row: DriverDocument | null; defaultDriverId: string; drivers: { id: string; name: string }[]; onSaved: () => Promise<void> }) {
  const [driverId, setDriverId] = useState(row?.driver_id ?? defaultDriverId);
  const [type, setType] = useState(row?.document_type ?? "بیمه شخص ثالث");
  const [number, setNumber] = useState(row?.document_number ?? "");
  const [date, setDate] = useState(row?.expires_on ?? "");
  const [days, setDays] = useState(String(row?.warning_days ?? 30));
  const [notes, setNotes] = useState(row?.notes ?? "");
  const [busy, setBusy] = useState(false);
  async function save(e: FormEvent) {
    e.preventDefault(); if (!driverId || !date || !type.trim()) return;
    const warning = Number(toEnDigits(days));
    if (!Number.isInteger(warning) || warning < 1 || warning > 365) return void toast.error("مهلت هشدار باید بین ۱ تا ۳۶۵ روز باشد");
    setBusy(true);
    try { const data = { driver_id: driverId, document_type: type.trim(), document_number: number.trim() || null, expires_on: date, warning_days: warning, notes: notes.trim() || null }; const result = row ? await supabase.from("driver_documents").update(data).eq("id", row.id) : await supabase.from("driver_documents").insert({ ...data, id: crypto.randomUUID() }); if (result.error) throw result.error; await onSaved(); toast.success("مدرک ذخیره شد"); } catch (err) { toast.error(readError(err)); } finally { setBusy(false); }
  }
  return <form className="space-y-4" onSubmit={save}><div className="space-y-2"><Label htmlFor="doc-driver">راننده</Label><select id="doc-driver" required value={driverId} onChange={(e) => setDriverId(e.target.value)} className="h-10 w-full rounded-lg border border-input bg-background px-3 text-sm"><option value="">انتخاب راننده</option>{drivers.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}</select></div><div className="space-y-2"><Label htmlFor="doc-type">نوع مدرک</Label><Input id="doc-type" list="doc-types" required maxLength={120} value={type} onChange={(e) => setType(e.target.value)} /><datalist id="doc-types">{["بیمه شخص ثالث", "بیمه بدنه", "بیمه تأمین اجتماعی", "گواهینامه", "معاینه فنی", "کارت سلامت", "قرارداد همکاری"].map((t) => <option value={t} key={t} />)}</datalist></div><div className="space-y-2"><Label htmlFor="doc-number">شماره مدرک / بیمه‌نامه</Label><Input id="doc-number" maxLength={120} value={number} onChange={(e) => setNumber(e.target.value)} /></div><div className="grid grid-cols-2 gap-3"><div className="space-y-2"><Label htmlFor="doc-date">تاریخ انقضا</Label><JalaliDatePicker id="doc-date" value={date} onChange={setDate} required /></div><div className="space-y-2"><Label htmlFor="doc-days">هشدار چند روز قبل؟</Label><Input id="doc-days" inputMode="numeric" value={toFaDigits(days)} onChange={(e) => setDays(toEnDigits(e.target.value))} required /></div></div><div className="space-y-2"><Label htmlFor="doc-notes">شرکت بیمه / اطلاعات تکمیلی</Label><Textarea id="doc-notes" maxLength={1000} value={notes} onChange={(e) => setNotes(e.target.value)} /></div><Button className="w-full" variant="hero" type="submit" disabled={busy}>{busy ? <Loader2 className="animate-spin" /> : <Plus />} ذخیره مدرک</Button></form>;
}
