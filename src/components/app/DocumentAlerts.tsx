import { Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { Bell } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { documentAlertsQuery } from "@/lib/travel-queries";
import { formatJalali, toFaDigits } from "@/lib/fa";
export function DocumentAlerts() {
  const alerts = useQuery(documentAlertsQuery);
  return <Popover><PopoverTrigger asChild><Button variant="ghost" size="icon" className="relative" aria-label="هشدار مدارک رانندگان"><Bell className="h-5 w-5" />{alerts.data?.total ? <span className="absolute -top-1 -right-1 grid h-5 min-w-5 place-items-center rounded-full bg-destructive px-1 text-[10px] text-destructive-foreground">{toFaDigits(alerts.data.total)}</span> : null}</Button></PopoverTrigger><PopoverContent dir="rtl" align="end" className="w-80 max-w-[calc(100vw-2rem)]"><h3 className="mb-3 font-bold">هشدار مدارک رانندگان</h3>{alerts.error ? <p className="text-sm text-destructive">دریافت هشدارها انجام نشد.</p> : alerts.isLoading ? <p className="text-sm">در حال بررسی…</p> : alerts.data?.total ? <div className="max-h-72 space-y-3 overflow-y-auto">{alerts.data.rows.map((r) => <div key={r.id} className="border-b pb-2 text-sm"><strong>{r.driver_name} · {r.document_type}</strong><p className="mt-1 text-muted-foreground">انقضا: {r.expires_on ? formatJalali(`${r.expires_on}T12:00:00Z`) : "—"}</p></div>)}</div> : <p className="text-sm text-muted-foreground">مدرکی نزدیک به انقضا نیست.</p>}<Button asChild variant="outline" className="mt-4 w-full"><Link to="/admin/documents">مدیریت مدارک</Link></Button></PopoverContent></Popover>;
}
