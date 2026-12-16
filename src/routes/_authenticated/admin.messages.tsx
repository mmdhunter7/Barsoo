import { undoDelete } from "@/lib/deletion";
import { createFileRoute } from "@tanstack/react-router";
import { useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { useState } from "react";
import { CheckCheck, ChevronDown, Mail, MailOpen, MessageSquareText, Reply, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { EmptyState, PageHeader } from "@/components/app/AppShell";
import { isRead, messageDate } from "@/components/app/MessagesPanel";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Input } from "@/components/ui/input";
import { messagesQuery, type MessageRow } from "@/lib/queries";
import { ROLE_LABEL, toFaDigits } from "@/lib/fa";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_authenticated/admin/messages")({
  head: () => ({ meta: [{ title: "پیام‌ها · مدیر | برسو" }, { name: "description", content: "پیام‌ها · مدیر در سامانهٔ حمل‌ونقل کارکنان مهندسی برسو." }, { property: "og:title", content: "پیام‌ها · مدیر | برسو" }, { property: "og:description", content: "پیام‌ها · مدیر در سامانهٔ حمل‌ونقل کارکنان مهندسی برسو." }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" }] }),
  loader: ({ context }) => context.queryClient.ensureQueryData(messagesQuery),
  component: MessagesPage,
});

function MessagesPage() {
  const { data: messages } = useSuspenseQuery(messagesQuery);
  const queryClient = useQueryClient();
  const [openId, setOpenId] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const unread = messages.filter((m) => !isRead(m)).length;
  const refresh = () => queryClient.invalidateQueries({ queryKey: ["messages"] });

  async function open(m: MessageRow) {
    setOpenId((id) => (id === m.id ? null : m.id));
    if (isRead(m)) return;
    const { error } = await supabase.from("messages").update({ read_at: new Date().toISOString() }).eq("id", m.id);
    if (error) return void toast.error("ثبت وضعیت خوانده‌شدن انجام نشد");
    await refresh();
  }

  async function remove(id: string) {
    let error: Error | null = null;
    try { await undoDelete("messages", id, queryClient); } catch (e) { error = e instanceof Error ? e : new Error("حذف انجام نشد"); }
    if (error) return void toast.error("حذف انجام نشد");
    await refresh();
  }

  return (
    <div className="mx-auto max-w-4xl">
      <PageHeader title="پیام‌های رانندگان و کارکنان" description={unread ? `${toFaDigits(unread)} پیام خوانده‌نشده — با باز کردن هر پیام، سبز می‌شود.` : "همهٔ پیام‌ها خوانده شده‌اند."} />
      <Input aria-label="جستجوی پیام‌ها" placeholder="جستجوی فرستنده، موضوع یا متن پیام…" value={search} onChange={(e) => setSearch(e.target.value)} className="mb-4" />
      {messages.length === 0 ? (
        <EmptyState icon={MessageSquareText} title="پیامی دریافت نشده" text="پیام‌هایی که رانندگان و کارکنان می‌فرستند اینجا نمایش داده می‌شود." />
      ) : (
        <ul className="space-y-3">
          {messages.filter((m) => [m.sender_name, m.subject, m.body].some((s) => s.includes(search.trim()))).map((m) => {
            const read = isRead(m);
            const expanded = openId === m.id;
            return (
              <li key={m.id} className={cn("overflow-hidden rounded-2xl border transition-colors", read ? "border-success/40 bg-success/10" : "border-warning/50 bg-warning/10")}>
                <button type="button" onClick={() => void open(m)} className="flex w-full items-center gap-3 p-4 text-right">
                  <span className={cn("grid h-10 w-10 shrink-0 place-items-center rounded-xl", read ? "bg-success text-success-foreground" : "bg-warning text-warning-foreground")}>
                    {read ? <MailOpen className="h-5 w-5" /> : <Mail className="h-5 w-5" />}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-bold">{m.subject}</span>
                    <span className="block text-xs text-muted-foreground">{m.sender_name} · {ROLE_LABEL[m.sender_role]} · {messageDate(m.created_at)}</span>
                  </span>
                  {read ? <span className="hidden items-center gap-1 text-xs font-bold text-success sm:inline-flex"><CheckCheck className="h-4 w-4" /> خوانده شد</span> : <span className="hidden text-xs font-bold sm:inline">جدید</span>}
                  <ChevronDown className={cn("h-4 w-4 shrink-0 transition-transform", expanded && "rotate-180")} />
                </button>
                {expanded ? <MessageBody m={m} onChanged={refresh} onDelete={() => void remove(m.id)} /> : null}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

function MessageBody({ m, onChanged, onDelete }: { m: MessageRow; onChanged: () => Promise<void>; onDelete: () => void }) {
  const [reply, setReply] = useState(m.reply ?? "");
  const [busy, setBusy] = useState(false);
  async function save() {
    if (!reply.trim()) return void toast.error("متن پاسخ را بنویسید");
    setBusy(true);
    const { error } = await supabase.from("messages").update({ reply: reply.trim(), replied_at: new Date().toISOString() }).eq("id", m.id);
    setBusy(false);
    if (error) return void toast.error("ثبت پاسخ انجام نشد");
    await onChanged();
    toast.success("پاسخ ثبت شد");
  }
  return (
    <div className="space-y-3 border-t bg-card p-4">
      <p className="whitespace-pre-wrap break-words text-sm leading-8">{m.body}</p>
      <Textarea rows={2} value={reply} onChange={(e) => setReply(e.target.value)} placeholder="پاسخ به فرستنده (اختیاری)" className="rounded-xl" />
      <div className="flex flex-wrap justify-between gap-2">
        <Button size="sm" variant="soft" onClick={() => void save()} disabled={busy}><Reply /> ثبت پاسخ</Button>
        <Button size="sm" variant="ghost" onClick={onDelete} className="text-destructive"><Trash2 /> حذف پیام</Button>
      </div>
    </div>
  );
}
