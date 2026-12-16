import { createFileRoute } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState, type FormEvent } from "react";
import { Plane, Plus, Pencil, Loader2, ArrowLeftRight } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { PageHeader, EmptyState } from "@/components/app/AppShell";
import { ConfirmDelete } from "@/components/app/ConfirmDelete";
import { JalaliDatePicker } from "@/components/app/JalaliDatePicker";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { flightsQuery, type FlightTraveler } from "@/lib/travel-queries";
import { formatJalali, formatTime, toFaDigits } from "@/lib/fa";
import { readError } from "@/lib/errors";
import { TicketAttachment, TicketDownload, uploadTicket, removeTicketFiles } from "@/components/app/TicketAttachment";
import type { Database } from "@/integrations/supabase/types";
export const Route = createFileRoute("/_authenticated/admin/flights")({
  head: () => ({ meta: [{ title: "پروازها و بلیط‌ها | برسو" }, { name: "description", content: "ثبت پروازها و بلیط‌های رفت و برگشت در سامانه برسو." }, { property: "og:title", content: "پروازها و بلیط‌ها | برسو" }, { property: "og:description", content: "مدیریت بلیط رفت و برگشت و اطلاعات مسافران پرواز برسو." }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" }] }),
  loader: ({ context }) => context.queryClient.ensureQueryData(flightsQuery("", 0)), component: FlightsPage,
});
function FlightsPage() {
  const client = useQueryClient();
  const [search, setSearch] = useState(""); const [page, setPage] = useState(0);
  const [open, setOpen] = useState(false); const [editing, setEditing] = useState<FlightTraveler | null>(null);
  const records = useQuery(flightsQuery(search, page));
  const refresh = () => client.invalidateQueries({ queryKey: ["flight-travelers"] });
  return <div><PageHeader title="پروازها" description={`${records.data ? toFaDigits(records.data.total) : "…"} سفر ثبت‌شده`} actions={<Button variant="hero" onClick={() => { setEditing(null); setOpen(true); }}><Plus /> ثبت سفر</Button>} /><Input aria-label="جستجوی پروازها" placeholder="جستجوی نام، تلفن، شماره پرواز یا بلیط…" maxLength={100} value={search} onChange={(e) => { setSearch(e.target.value); setPage(0); }} className="mb-5 max-w-lg" />
  {records.error ? <p role="alert" className="text-destructive">{readError(records.error)}</p> : records.isLoading ? <Loader2 className="animate-spin" /> : records.data?.rows.length ? <div className="grid gap-4 xl:grid-cols-2">{records.data.rows.map((r) => <article key={r.id} data-record-id={r.id} className="rounded-lg border bg-card p-5"><div className="flex items-center gap-3"><Plane className="h-5 w-5 text-primary" /><div className="min-w-0"><h3 className="break-words font-bold">{r.full_name}</h3><p className="text-xs text-muted-foreground">{toFaDigits(r.phone) || "—"}</p></div><div className="mr-auto flex gap-1"><Button variant="ghost" size="icon" aria-label="ویرایش سفر" onClick={() => { setEditing(r); setOpen(true); }}><Pencil className="h-4 w-4" /></Button><ConfirmDelete title="حذف سفر پرواز؟" description={r.full_name} onConfirm={async () => { const { error } = await supabase.from("flight_travelers").delete().eq("id", r.id); if (error) throw error; try { await removeTicketFiles([r.outbound_file, r.return_file]); } catch { toast.error("سفر حذف شد؛ پاک‌سازی فایل بلیط انجام نشد"); } await refresh(); toast.success("سفر حذف شد"); }} /></div></div><div className="mt-4 grid gap-4 sm:grid-cols-2">{(["outbound", "return"] as const).map((leg) => <TicketLeg key={leg} row={r} leg={leg} />)}</div>{r.notes ? <p className="mt-4 break-words border-t pt-3 text-sm">{r.notes}</p> : null}</article>)}</div> : <EmptyState icon={Plane} title="سفری پیدا نشد" text="" />}
  <div className="mt-5 flex gap-2"><Button variant="outline" disabled={!page} onClick={() => setPage((p) => p - 1)}>صفحه قبل</Button><Button variant="outline" disabled={(page + 1) * 20 >= (records.data?.total ?? 0)} onClick={() => setPage((p) => p + 1)}>صفحه بعد</Button></div>
  <Dialog open={open} onOpenChange={setOpen}><DialogContent dir="rtl" className="max-h-[90vh] overflow-y-auto sm:max-w-2xl"><DialogHeader className="text-right sm:text-right"><DialogTitle>{editing ? "ویرایش سفر پرواز" : "ثبت سفر پرواز"}</DialogTitle><DialogDescription>اطلاعات مسافر و بلیط رفت و برگشت</DialogDescription></DialogHeader>{open ? <FlightForm key={editing?.id ?? "new"} row={editing} onSaved={async () => { await refresh(); setPage(0); setOpen(false); }} /> : null}</DialogContent></Dialog>
  </div>;
}
function TicketLeg({ row, leg }: { row: FlightTraveler; leg: "outbound" | "return" }) {
  const file = row[`${leg}_file`];
  const date = row[`${leg}_date`];
  return <section className="border-r-2 border-primary/30 pr-3">
    <h4 className="mb-2 flex items-center gap-2 text-sm font-bold"><ArrowLeftRight className="h-4 w-4" />{leg === "outbound" ? "بلیط رفت" : "بلیط برگشت"}</h4>
    {date ? <><p className="text-sm">{row[`${leg}_origin`] || "—"} ← {row[`${leg}_destination`] || "—"}</p><p className="mt-1 text-xs">{formatJalali(`${date}T12:00:00Z`)} · {formatTime(row[`${leg}_time`]) || "—"}</p><p className="mt-2 text-xs text-muted-foreground">پرواز: {toFaDigits(row[`${leg}_number`]) || "—"}</p><p className="break-words text-xs text-muted-foreground">بلیط: {toFaDigits(row[`${leg}_ticket`]) || "—"}</p>{file ? <TicketDownload path={file} /> : null}</> : <p className="text-xs text-muted-foreground">ثبت نشده</p>}
  </section>;
}
type FlightInput = Database["public"]["Tables"]["flight_travelers"]["Insert"];
function FlightForm({ row, onSaved }: { row: FlightTraveler | null; onSaved: () => Promise<void> }) {
  const [values, setValues] = useState<FlightInput>(row ?? { full_name: "" });
  const [busy, setBusy] = useState(false);
  const [files, setFiles] = useState<{ outbound: File | null; return: File | null }>({ outbound: null, return: null });
  function field(key: keyof FlightInput, value: string) { setValues((v) => ({ ...v, [key]: value || null })); }
  async function save(e: FormEvent) {
    e.preventDefault();
    if (!values.full_name.trim()) return void toast.error("نام مسافر را وارد کنید");
    if (!values.outbound_date && !values.return_date) return void toast.error("تاریخ رفت یا برگشت را انتخاب کنید");
    if (values.outbound_date && values.return_date && values.return_date < values.outbound_date) return void toast.error("تاریخ برگشت نمی‌تواند قبل از رفت باشد");
    setBusy(true);
    const uploaded: string[] = [];
    let saved = false;
    try {
      const { id: _id, created_at: _created, ...data } = values;
      data.full_name = data.full_name.trim();
      for (const leg of ["outbound", "return"] as const) { const file = files[leg]; if (file) { const path = await uploadTicket(file); uploaded.push(path); data[`${leg}_file`] = path; } }
      const result = row ? await supabase.from("flight_travelers").update(data).eq("id", row.id) : await supabase.from("flight_travelers").insert({ ...data, id: crypto.randomUUID() });
      if (result.error) throw result.error;
      saved = true;
      if (row) { try { await removeTicketFiles([row.outbound_file !== data.outbound_file ? row.outbound_file : null, row.return_file !== data.return_file ? row.return_file : null]); } catch { toast.error("سفر ذخیره شد؛ پاک‌سازی فایل قبلی انجام نشد"); } }
      await onSaved(); toast.success("سفر ذخیره شد");
    } catch (error) { if (!saved) await removeTicketFiles(uploaded).catch(() => {}); toast.error(readError(error)); } finally { setBusy(false); }
  }
  return <form onSubmit={save} className="space-y-5"><div className="grid gap-3 sm:grid-cols-2"><div className="space-y-2"><Label htmlFor="flight-name">نام و نام خانوادگی</Label><Input id="flight-name" required maxLength={120} value={values.full_name} onChange={(e) => setValues((v) => ({ ...v, full_name: e.target.value }))} /></div><div className="space-y-2"><Label htmlFor="flight-phone">تلفن مسافر</Label><Input id="flight-phone" maxLength={30} value={values.phone ?? ""} onChange={(e) => field("phone", e.target.value)} /></div></div>
  {(["outbound", "return"] as const).map((leg) => <section key={leg} className="border-t pt-4"><h3 className="mb-3 flex items-center gap-2 font-bold"><Plane className="h-4 w-4 text-primary" />{leg === "outbound" ? "بلیط رفت" : "بلیط برگشت"}</h3><div className="grid gap-3 sm:grid-cols-2"><div className="space-y-2"><Label htmlFor={`${leg}-date`}>تاریخ {leg === "outbound" ? "رفت" : "برگشت"}</Label><JalaliDatePicker id={`${leg}-date`} value={values[`${leg}_date`] ?? ""} onChange={(v) => field(`${leg}_date`, v)} /></div><div className="space-y-2"><Label htmlFor={`${leg}-time`}>ساعت پرواز</Label><Input id={`${leg}-time`} type="time" value={values[`${leg}_time`]?.slice(0, 5) ?? ""} onChange={(e) => field(`${leg}_time`, e.target.value)} /></div>{([ ["origin", "مبدا"], ["destination", "مقصد"], ["number", "شماره پرواز"], ["ticket", "شماره بلیط / رزرو"] ] as const).map(([key, label]) => <div className="space-y-2" key={key}><Label htmlFor={`${leg}-${key}`}>{label}</Label><Input id={`${leg}-${key}`} maxLength={120} value={values[`${leg}_${key}`] ?? ""} onChange={(e) => field(`${leg}_${key}`, e.target.value)} /></div>)}<TicketAttachment id={`${leg}-file`} path={values[`${leg}_file`] ?? null} file={files[leg]} onFile={(file) => setFiles((v) => ({ ...v, [leg]: file }))} onRemove={() => field(`${leg}_file`, "")} /></div></section>)}
  <div className="space-y-2"><Label htmlFor="flight-notes">توضیحات سفر</Label><Textarea id="flight-notes" maxLength={1000} value={values.notes ?? ""} onChange={(e) => field("notes", e.target.value)} /></div><Button variant="hero" type="submit" className="w-full" disabled={busy}>{busy ? <Loader2 className="animate-spin" /> : <Plus />} ذخیره سفر</Button></form>;
}
