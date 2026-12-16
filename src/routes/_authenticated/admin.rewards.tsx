import { undoDelete } from "@/lib/deletion";
import { createFileRoute } from "@tanstack/react-router";
import { useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { useState, type FormEvent } from "react";
import { Award, Loader2, Plus, ShieldAlert } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { EmptyState, PageHeader } from "@/components/app/AppShell";
import { RewardItem, splitRewards } from "@/components/app/RewardsBoard";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { driversQuery, employeesQuery, rewardsQuery } from "@/lib/queries";
import { toEnDigits } from "@/lib/fa";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_authenticated/admin/rewards")({
  head: () => ({ meta: [{ title: "پاداش و جریمه · مدیر | برسو" }, { name: "description", content: "پاداش و جریمه · مدیر در سامانهٔ حمل‌ونقل کارکنان مهندسی برسو." }, { property: "og:title", content: "پاداش و جریمه · مدیر | برسو" }, { property: "og:description", content: "پاداش و جریمه · مدیر در سامانهٔ حمل‌ونقل کارکنان مهندسی برسو." }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" }] }),
  loader: ({ context }) =>
    Promise.all([context.queryClient.ensureQueryData(rewardsQuery), context.queryClient.ensureQueryData(driversQuery), context.queryClient.ensureQueryData(employeesQuery)]),
  component: RewardsPage,
});

const selectCls = "h-11 w-full rounded-xl border border-input bg-background px-3 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring";

function RewardsPage() {
  const { data: rows } = useSuspenseQuery(rewardsQuery);
  const { data: drivers } = useSuspenseQuery(driversQuery);
  const { data: employees } = useSuspenseQuery(employeesQuery);
  const queryClient = useQueryClient();
  const [kind, setKind] = useState<"reward" | "penalty">("reward");
  const [person, setPerson] = useState("");
  const [amount, setAmount] = useState("");
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const { rewards, penalties } = splitRewards(rows);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    const value = amount.trim() ? Number(toEnDigits(amount).replace(/[,٬\s]/g, "")) : 0;
    if (!person) return void toast.error("شخص را انتخاب کنید");
    if (!reason.trim()) return void toast.error("دلیل را بنویسید");
    if (!Number.isFinite(value) || value < 0) return void toast.error("مبلغ معتبر نیست");
    setBusy(true);
    const { error } = await supabase.from("rewards_penalties").insert({ person_id: person, kind, amount: Math.round(value), reason: reason.trim() });
    setBusy(false);
    if (error) return void toast.error("ثبت انجام نشد. دوباره تلاش کنید.");
    setAmount("");
    setReason("");
    await queryClient.invalidateQueries({ queryKey: ["rewards"] });
    toast.success(kind === "reward" ? "پاداش ثبت شد و در همهٔ پنل‌ها دیده می‌شود" : "جریمه ثبت شد؛ فقط خود شخص آن را می‌بیند");
  }

  async function remove(id: string) {
    let error: Error | null = null;
    try { await undoDelete("rewards_penalties", id, queryClient); } catch (e) { error = e instanceof Error ? e : new Error("حذف انجام نشد"); }
    if (error) return void toast.error("حذف انجام نشد");
    await queryClient.invalidateQueries({ queryKey: ["rewards"] });
    toast.success("حذف شد");
  }

  return (
    <div>
      <PageHeader title="پاداش و جریمه" description="پاداش‌ها را همه می‌بینند؛ جریمه را فقط خود شخص و مدیر." />
      <div className="grid gap-6 xl:grid-cols-[minmax(0,22rem)_1fr]">
        <form onSubmit={onSubmit} className="h-fit space-y-4 rounded-3xl border bg-card p-5 shadow-soft sm:p-6">
          <div className="grid grid-cols-2 gap-2 rounded-2xl bg-muted p-1">
            {([["reward", "پاداش", Award], ["penalty", "جریمه", ShieldAlert]] as const).map(([k, l, I]) => (
              <button key={k} type="button" onClick={() => setKind(k)} className={cn("inline-flex items-center justify-center gap-2 rounded-xl py-2.5 text-sm transition", kind === k ? (k === "reward" ? "bg-success font-bold text-success-foreground" : "bg-destructive font-bold text-destructive-foreground") : "text-muted-foreground")}>
                <I className="h-4 w-4" /> {l}
              </button>
            ))}
          </div>
          <div className="space-y-2">
            <Label htmlFor="rp-person">برای چه کسی</Label>
            <select id="rp-person" value={person} onChange={(e) => setPerson(e.target.value)} className={selectCls}>
              <option value="">انتخاب کنید…</option>
              <optgroup label="رانندگان">{drivers.map((d) => <option key={d.id} value={d.id}>{d.profile.full_name}</option>)}</optgroup>
              <optgroup label="کارکنان">{employees.map((d) => <option key={d.id} value={d.id}>{d.profile.full_name}</option>)}</optgroup>
            </select>
          </div>
          <div className="space-y-2"><Label htmlFor="rp-amount">مبلغ (تومان) — اختیاری</Label><Input id="rp-amount" dir="ltr" inputMode="numeric" value={amount} onChange={(e) => setAmount(e.target.value)} className="h-11 rounded-xl text-left" placeholder="0" /></div>
          <div className="space-y-2"><Label htmlFor="rp-reason">دلیل</Label><Textarea id="rp-reason" rows={3} maxLength={500} value={reason} onChange={(e) => setReason(e.target.value)} className="rounded-xl" /></div>
          <Button type="submit" variant="hero" size="lg" className="w-full" disabled={busy}>{busy ? <Loader2 className="animate-spin" /> : <Plus />} ثبت {kind === "reward" ? "پاداش" : "جریمه"}</Button>
        </form>
        <div className="grid gap-6 lg:grid-cols-2">
          <section className="rounded-3xl border bg-card p-5 shadow-soft">
            <h2 className="flex items-center gap-2 font-bold"><Award className="h-5 w-5 text-success" /> پاداش‌ها</h2>
            {rewards.length ? <ul className="mt-4 space-y-3">{rewards.map((r) => <RewardItem key={r.id} row={r} onDelete={remove} />)}</ul> : <div className="mt-4"><EmptyState icon={Award} title="پاداشی ثبت نشده" text="اولین پاداش را از فرم کناری ثبت کنید." /></div>}
          </section>
          <section className="rounded-3xl border bg-card p-5 shadow-soft">
            <h2 className="flex items-center gap-2 font-bold"><ShieldAlert className="h-5 w-5 text-destructive" /> جریمه‌ها</h2>
            {penalties.length ? <ul className="mt-4 space-y-3">{penalties.map((r) => <RewardItem key={r.id} row={r} onDelete={remove} />)}</ul> : <div className="mt-4"><EmptyState icon={ShieldAlert} title="جریمه‌ای ثبت نشده" text="جریمه‌ها فقط برای خود شخص نمایش داده می‌شوند." /></div>}
          </section>
        </div>
      </div>
    </div>
  );
}
