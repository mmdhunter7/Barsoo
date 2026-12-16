import { createFileRoute } from "@tanstack/react-router";
import { useQuery, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { useState } from "react";
import { Plus } from "lucide-react";
import { PageHeader } from "@/components/app/AppShell";
import { StandbyForm, StandbyHistory } from "@/components/missions/StandbyHistory";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { JalaliDatePicker } from "@/components/app/JalaliDatePicker";
import { DriverFolders } from "@/components/app/DriverFolders";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { driversQuery, historyTotalQuery } from "@/lib/queries";
import { toFaDigits } from "@/lib/fa";
import { iranToday } from "@/lib/time";


export const Route = createFileRoute("/_authenticated/admin/standby")({
  head: () => ({ meta: [
    { title: "در اختیار رانندگان | برسو" },
    { name: "description", content: "ثبت و جست‌وجوی تاریخ سوابق در اختیار رانندگان برسو." },
    { property: "og:title", content: "در اختیار رانندگان | برسو" },
    { property: "og:description", content: "بایگانی سوابق در اختیار رانندگان برسو به تفکیک تاریخ." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary" },
  ] }),
  loader: ({ context }) => context.queryClient.ensureQueryData(driversQuery),
  component: StandbyPage,
});

function StandbyPage() {
  const { data: drivers } = useSuspenseQuery(driversQuery);
  const client = useQueryClient();
  const [from, setFrom] = useState(iranToday());
  const [to, setTo] = useState(iranToday());
  const [open, setOpen] = useState(false);
  const [driverId, setDriverId] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const total = useQuery(historyTotalQuery("standby", driverId));
  const [cursors, setCursors] = useState<Array<{ date: string; id: string }>>([]);
  return <div>
    <PageHeader title="در اختیار" description={total.isError ? "شمارش سوابق انجام نشد" : `تعداد کل سوابق در اختیار${driverId ? " این راننده" : ""}: ${total.data == null ? "…" : toFaDigits(total.data)}`} actions={driverId && drivers.some((d) => d.id === driverId && d.profile.is_active) ? <Button variant="hero" onClick={() => setOpen(true)}><Plus /> ثبت در اختیار</Button> : null} />
    <DriverFolders kind="standby" drivers={drivers} selected={driverId} onSelect={(id) => { setDriverId(id); setSearch(""); setCursors([]); }} />
    {driverId ? <>
    <Input aria-label="جستجوی در اختیار" placeholder="جستجوی خودرو یا توضیحات…" maxLength={100} value={search} onChange={(e) => { setSearch(e.target.value); setCursors([]); }} className="mb-4" />
    <div className="mb-6 grid gap-4 sm:grid-cols-2">
      <div className="space-y-2"><Label htmlFor="standby-from">از تاریخ</Label><JalaliDatePicker id="standby-from" value={from} onChange={(value) => { setFrom(value); setCursors([]); }} /></div>
      <div className="space-y-2"><Label htmlFor="standby-to">تا تاریخ</Label><JalaliDatePicker id="standby-to" value={to} onChange={(value) => { setTo(value); setCursors([]); }} /></div>
    </div>
    {!from || !to || from > to ? <p role="alert" className="text-destructive">بازهٔ تاریخ معتبر انتخاب کنید.</p> : <StandbyHistory drivers={drivers} filter={{ from, to, driverId, search, cursor: cursors.at(-1) ?? null }} previous={cursors.length ? () => setCursors((all) => all.slice(0, -1)) : null} next={(cursor) => setCursors((all) => [...all, cursor])} />}
    <Dialog open={open} onOpenChange={setOpen}><DialogContent dir="rtl"><DialogHeader className="text-right sm:text-right"><DialogTitle>ثبت در اختیار راننده</DialogTitle><DialogDescription>سابقهٔ در اختیار</DialogDescription></DialogHeader><StandbyForm key={open ? "open" : "closed"} drivers={drivers} defaultDriverId={driverId ?? ""} defaultDate={from || iranToday()} onSaved={async (date) => { setFrom(date); setTo(date); setCursors([]); setOpen(false); await client.invalidateQueries({ queryKey: ["standby-history"] }); }} /></DialogContent></Dialog>
    </> : null}
  </div>;
}