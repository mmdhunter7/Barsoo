import { undoDelete } from "@/lib/deletion";
import { createFileRoute } from "@tanstack/react-router";
import { useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { useState } from "react";
import { Info, Loader2, Save, Send } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { EmptyState, PageHeader } from "@/components/app/AppShell";
import { messageDate } from "@/components/app/MessagesPanel";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { settingsQuery, smsOutboxQuery } from "@/lib/queries";
import { toFaDigits } from "@/lib/fa";

import { ConfirmDelete } from "@/components/app/ConfirmDelete";
export const Route = createFileRoute("/_authenticated/admin/sms")({
  head: () => ({ meta: [{ title: "سامانهٔ پیامک · مدیر | برسو" }, { name: "description", content: "سامانهٔ پیامک · مدیر در سامانهٔ حمل‌ونقل کارکنان مهندسی برسو." }, { property: "og:title", content: "سامانهٔ پیامک · مدیر | برسو" }, { property: "og:description", content: "سامانهٔ پیامک · مدیر در سامانهٔ حمل‌ونقل کارکنان مهندسی برسو." }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" }] }),
  loader: ({ context }) => Promise.all([context.queryClient.ensureQueryData(settingsQuery), context.queryClient.ensureQueryData(smsOutboxQuery)]),
  component: SmsPage,
});

const STATUS: Record<string, { label: string; cls: string }> = {
  sent: { label: "ارسال شد", cls: "bg-success/15 text-success" },
  failed: { label: "ناموفق", cls: "bg-destructive/15 text-destructive" },
  queued: { label: "در صف", cls: "bg-muted text-muted-foreground" },
  not_configured: { label: "آماده — سامانه هنوز راه‌اندازی نشده", cls: "bg-warning/20 text-warning-foreground" },
};

function SmsPage() {
  const { data: s } = useSuspenseQuery(settingsQuery);
  const { data: outbox } = useSuspenseQuery(smsOutboxQuery);
  const queryClient = useQueryClient();
  const [f, setF] = useState({
    enabled: s?.sms_enabled ?? false,
    auto: s?.sms_auto_send ?? true,
    passengers: s?.sms_notify_passengers ?? false,
    provider: s?.sms_provider ?? "kavenegar",
    sender: s?.sms_sender ?? "",
  });
  const [busy, setBusy] = useState(false);

  async function removeSms(id: string) {
    let error: Error | null = null;
    try { await undoDelete("sms_outbox", id, queryClient); } catch (e) { error = e instanceof Error ? e : new Error("حذف انجام نشد"); }
    if (error) return void toast.error("حذف پیامک ناموفق بود");
    await queryClient.invalidateQueries({ queryKey: ["sms-outbox"] });
    toast.success("پیامک حذف شد");
  }

  async function save() {
    setBusy(true);
    const { error } = await supabase
      .from("company_settings")
      .update({ sms_enabled: f.enabled, sms_auto_send: f.auto, sms_notify_passengers: f.passengers, sms_provider: f.provider || null, sms_sender: f.sender.trim() || null })
      .eq("id", 1);
    setBusy(false);
    if (error) return void toast.error("ذخیره انجام نشد");
    await queryClient.invalidateQueries({ queryKey: ["company-settings"] });
    toast.success("تنظیمات پیامک ذخیره شد");
  }

  return (
    <div>
      <PageHeader title="سامانهٔ پیامک" description="پس از ثبت ماموریت یا انتشار برنامه، پیامک مبدا، مقصد، ساعت حرکت و نام مسافران ساخته می‌شود." />
      <div className="grid gap-6 xl:grid-cols-[minmax(0,24rem)_1fr]">
        <section className="h-fit space-y-5 rounded-3xl border bg-card p-5 shadow-soft sm:p-6">
          <div className="flex items-start gap-3 rounded-2xl bg-accent/60 p-4 text-sm leading-7">
            <Info className="mt-1 h-4 w-4 shrink-0 text-primary" />
            <span>ارسال واقعی هنوز راه‌اندازی نشده است. تا آن زمان متن هر پیامک ساخته و در فهرست روبه‌رو نگه داشته می‌شود تا ببینید چه چیزی ارسال خواهد شد.</span>
          </div>
          <Row label="ارسال واقعی پیامک" hint="پس از راه‌اندازی سامانهٔ پیامکی روشن کنید" checked={f.enabled} onChange={(v) => setF({ ...f, enabled: v })} />
          <Row label="ارسال خودکار پس از ثبت" hint="بلافاصله پس از ثبت ماموریت یا انتشار برنامه" checked={f.auto} onChange={(v) => setF({ ...f, auto: v })} />
          <Row label="پیامک برای مسافران" hint="علاوه بر راننده، برای هر مسافر هم ساخته شود" checked={f.passengers} onChange={(v) => setF({ ...f, passengers: v })} />
          <div className="space-y-2">
            <Label htmlFor="sms-provider">سامانهٔ پیامکی</Label>
            <select id="sms-provider" value={f.provider} onChange={(e) => setF({ ...f, provider: e.target.value })} className="h-11 w-full rounded-xl border border-input bg-background px-3 text-sm">
              <option value="kavenegar">کاوه‌نگار</option>
              <option value="other">سامانهٔ دیگر (بعداً مشخص می‌شود)</option>
            </select>
          </div>
          <div className="space-y-2"><Label htmlFor="sms-sender">شمارهٔ فرستنده</Label><Input id="sms-sender" dir="ltr" value={f.sender} onChange={(e) => setF({ ...f, sender: e.target.value })} className="h-11 rounded-xl text-left" placeholder="1000xxxx" /></div>
          <Button variant="hero" size="lg" className="w-full" onClick={() => void save()} disabled={busy}>{busy ? <Loader2 className="animate-spin" /> : <Save />} ذخیرهٔ تنظیمات</Button>
        </section>
        <section className="min-w-0">
          <h2 className="mb-4 font-bold">پیامک‌های ساخته‌شده ({toFaDigits(outbox.length)})</h2>
          {outbox.length ? (
            <ul className="space-y-3">
              {outbox.map((o) => {
                const st = STATUS[o.status] ?? STATUS["queued"]!;
                return (
                  <li key={o.id} className="rounded-2xl border bg-card p-4 shadow-soft">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-bold">{o.recipient_name || "—"} <span dir="ltr" className="text-sm font-normal text-muted-foreground">{toFaDigits(o.recipient_phone)}</span></span>
                      <span className="flex items-center gap-1">
                        <span className={`rounded-full px-2.5 py-1 text-xs font-bold ${st.cls}`}>{st.label}</span>
                        <ConfirmDelete title="حذف پیامک؟" description="این پیامک از فهرست پاک می‌شود." onConfirm={() => removeSms(o.id)} />
                      </span>
                    </div>
                    <p className="mt-2 whitespace-pre-wrap break-words rounded-xl bg-muted p-3 text-sm leading-7">{o.body}</p>
                    <div className="mt-2 text-xs text-muted-foreground">{messageDate(o.created_at)}{o.error ? ` — خطا: ${o.error}` : ""}</div>
                  </li>
                );
              })}
            </ul>
          ) : (
            <EmptyState icon={Send} title="هنوز پیامکی ساخته نشده" text="پس از ثبت اولین ماموریت، متن پیامک راننده اینجا دیده می‌شود." />
          )}
        </section>
      </div>
    </div>
  );
}

function Row({ label, hint, checked, onChange }: { label: string; hint: string; checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <label className="flex cursor-pointer items-center justify-between gap-4">
      <span><span className="block text-sm font-bold">{label}</span><span className="block text-xs text-muted-foreground">{hint}</span></span>
      <Switch dir="ltr" checked={checked} onCheckedChange={onChange} />
    </label>
  );
}
