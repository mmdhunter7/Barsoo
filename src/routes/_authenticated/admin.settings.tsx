import { createFileRoute } from "@tanstack/react-router";
import { useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { useState, type FormEvent } from "react";
import { Factory, Loader2, Save } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { PageHeader } from "@/components/app/AppShell";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { settingsQuery } from "@/lib/queries";
import { toEnDigits } from "@/lib/fa";
import { LocationPicker } from "@/components/map/LocationPicker";

export const Route = createFileRoute("/_authenticated/admin/settings")({
  head: () => ({ meta: [{ title: "تنظیمات شرکت · مدیر | برسو" }, { name: "description", content: "تنظیمات شرکت · مدیر در سامانهٔ حمل‌ونقل کارکنان مهندسی برسو." }, { property: "og:title", content: "تنظیمات شرکت · مدیر | برسو" }, { property: "og:description", content: "تنظیمات شرکت · مدیر در سامانهٔ حمل‌ونقل کارکنان مهندسی برسو." }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" }] }),
  loader: ({ context }) => context.queryClient.ensureQueryData(settingsQuery),
  component: SettingsPage,
});

function SettingsPage() {
  const { data: s } = useSuspenseQuery(settingsQuery);
  const queryClient = useQueryClient();
  const [f, setF] = useState({
    name: s?.workplace_name ?? "",
    address: s?.workplace_address ?? "",
    lat: String(s?.workplace_lat ?? ""),
    lng: String(s?.workplace_lng ?? ""),
    morning: s?.morning_arrival_time?.slice(0, 5) ?? "07:00",
    afternoon: s?.afternoon_departure_time?.slice(0, 5) ?? "16:00",
    phone: s?.company_phone ?? "",
  });
  const [saving, setSaving] = useState(false);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    const lat = Number(toEnDigits(f.lat));
    const lng = Number(toEnDigits(f.lng));
    if (!Number.isFinite(lat) || !Number.isFinite(lng) || Math.abs(lat) > 90 || Math.abs(lng) > 180) return void toast.error("مختصات معتبر نیست");
    setSaving(true);
    const { error } = await supabase
      .from("company_settings")
      .update({ workplace_name: f.name, workplace_address: f.address, workplace_lat: lat, workplace_lng: lng, morning_arrival_time: f.morning, afternoon_departure_time: f.afternoon, company_phone: f.phone || null, updated_at: new Date().toISOString() })
      .eq("id", 1);
    setSaving(false);
    if (error) return void toast.error(error.message);
    await queryClient.invalidateQueries({ queryKey: ["company-settings"] });
    toast.success("تنظیمات ذخیره شد");
  }

  return (
    <div className="mx-auto max-w-3xl">
      <PageHeader title="تنظیمات شرکت" description="محل کار (مقصد سرویس‌ها) و ساعت‌های پایه سرویس صبح و عصر." />
      <form onSubmit={onSubmit} className="space-y-6 rounded-3xl border bg-card p-6 shadow-soft sm:p-8">
        <div className="flex items-center gap-3">
          <span className="grid h-12 w-12 place-items-center rounded-2xl bg-gradient-brand"><Factory className="h-5 w-5 text-primary-foreground" /></span>
          <h2 className="text-lg font-bold">مقصد سرویس‌ها</h2>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-2 sm:col-span-2"><Label>نام محل کار</Label><Input value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} required /></div>
          <div className="space-y-2 sm:col-span-2"><Label>نشانی</Label><Textarea rows={2} value={f.address} onChange={(e) => setF({ ...f, address: e.target.value })} required /></div>
          <div className="space-y-2 sm:col-span-2">
            <Label>محل دقیق درِ ورودی کارخانه روی نقشه</Label>
            <LocationPicker
              value={Number.isFinite(Number(toEnDigits(f.lat))) && f.lat && f.lng ? { lat: Number(toEnDigits(f.lat)), lng: Number(toEnDigits(f.lng)) } : null}
              onChange={(p) => setF((x) => ({ ...x, lat: p.lat.toFixed(6), lng: p.lng.toFixed(6) }))}
              fallbackCenter={{ lat: 29.9275, lng: 56.5722 }}
            />
            <p className="text-xs leading-6 text-muted-foreground">همهٔ مسیرهای صبح به این نقطه ختم می‌شوند و مسیرهای عصر از آن شروع می‌شوند؛ پین را دقیقاً روی درِ ورودی کارکنان بگذارید.</p>
          </div>
          <div className="space-y-2"><Label>ساعت رسیدن سرویس صبح</Label><Input type="time" dir="ltr" value={f.morning} onChange={(e) => setF({ ...f, morning: e.target.value })} /></div>
          <div className="space-y-2"><Label>ساعت حرکت سرویس عصر</Label><Input type="time" dir="ltr" value={f.afternoon} onChange={(e) => setF({ ...f, afternoon: e.target.value })} /></div>
          <div className="space-y-2 sm:col-span-2"><Label>تلفن شرکت</Label><Input dir="ltr" className="text-left" value={f.phone} onChange={(e) => setF({ ...f, phone: e.target.value })} /></div>
        </div>
        <Button type="submit" variant="hero" size="lg" disabled={saving}>{saving ? <Loader2 className="animate-spin" /> : <Save />} ذخیره تنظیمات</Button>
      </form>
    </div>
  );
}
