import { useSuspenseQuery } from "@tanstack/react-query";
import { Award, ShieldAlert, Trash2 } from "lucide-react";
import { EmptyState } from "@/components/app/AppShell";
import { rewardsQuery, type RewardRow } from "@/lib/queries";
import { ROLE_LABEL, formatJalali, formatToman } from "@/lib/fa";

/** Rewards are public to every signed-in person; penalties reach only their owner and admins (RLS). */
export function splitRewards(rows: RewardRow[]) {
  return { rewards: rows.filter((r) => r.kind === "reward"), penalties: rows.filter((r) => r.kind === "penalty") };
}

export function RewardItem({ row, onDelete }: { row: RewardRow; onDelete?: (id: string) => void }) {
  const reward = row.kind === "reward";
  return (
    <li className={`flex items-start gap-3 rounded-2xl border p-4 ${reward ? "border-success/30 bg-success/10" : "border-destructive/30 bg-destructive/10"}`}>
      <span className={`grid h-10 w-10 shrink-0 place-items-center rounded-xl ${reward ? "bg-success text-success-foreground" : "bg-destructive text-destructive-foreground"}`}>
        {reward ? <Award className="h-5 w-5" /> : <ShieldAlert className="h-5 w-5" />}
      </span>
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
          <span className="font-bold">{row.person_name || "—"}</span>
          <span className="rounded-full bg-card px-2 py-0.5 text-[11px] text-muted-foreground">{ROLE_LABEL[row.person_role]}</span>
          <span className="text-xs text-muted-foreground">{formatJalali(`${row.occurred_on}T12:00:00Z`, { year: "numeric", month: "long", day: "numeric" })}</span>
        </div>
        <p className="mt-1 break-words text-sm leading-7">{row.reason}</p>
        {row.amount > 0 ? <div className="mt-1 text-sm font-black">{formatToman(row.amount)}</div> : null}
      </div>
      {onDelete ? (
        <button type="button" onClick={() => onDelete(row.id)} aria-label="حذف" className="rounded-lg p-2 text-muted-foreground transition hover:bg-card hover:text-destructive">
          <Trash2 className="h-4 w-4" />
        </button>
      ) : null}
    </li>
  );
}

/** Driver / employee view: everyone's rewards, and only my own penalties. */
export function RewardsBoard({ myId }: { myId: string }) {
  const { data } = useSuspenseQuery(rewardsQuery);
  const { rewards, penalties } = splitRewards(data);
  const mine = penalties.filter((p) => p.person_id === myId);
  return (
    <div className="grid gap-6 lg:grid-cols-2">
      <section className="rounded-3xl border bg-card p-5 shadow-soft sm:p-6">
        <h2 className="flex items-center gap-2 font-bold"><Award className="h-5 w-5 text-success" /> تابلوی پاداش‌ها</h2>
        <p className="mt-1 text-xs text-muted-foreground">پاداش همهٔ همکاران برای همه قابل دیدن است.</p>
        {rewards.length ? (
          <ul className="mt-4 space-y-3">{rewards.map((r) => <RewardItem key={r.id} row={r} />)}</ul>
        ) : (
          <div className="mt-4"><EmptyState icon={Award} title="هنوز پاداشی ثبت نشده" text="پاداش‌هایی که مدیر ثبت می‌کند اینجا نمایش داده می‌شود." /></div>
        )}
      </section>
      <section className="rounded-3xl border bg-card p-5 shadow-soft sm:p-6">
        <h2 className="flex items-center gap-2 font-bold"><ShieldAlert className="h-5 w-5 text-destructive" /> جریمه‌های من</h2>
        <p className="mt-1 text-xs text-muted-foreground">این بخش را فقط خود شما و مدیر سیستم می‌بینید.</p>
        {mine.length ? (
          <ul className="mt-4 space-y-3">{mine.map((r) => <RewardItem key={r.id} row={r} />)}</ul>
        ) : (
          <p className="mt-6 rounded-2xl bg-muted px-4 py-6 text-center text-sm text-muted-foreground">جریمه‌ای برای شما ثبت نشده است.</p>
        )}
      </section>
    </div>
  );
}
