import { useState, type FormEvent } from "react";
import { useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { CheckCheck, Clock, Loader2, MessageSquareText, Send } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { EmptyState } from "@/components/app/AppShell";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { messagesQuery, type MessageRow } from "@/lib/queries";
import { formatJalali } from "@/lib/fa";

export function messageDate(iso: string) {
  return formatJalali(iso, { month: "long", day: "numeric", hour: "2-digit", minute: "2-digit" });
}

/** A message turns green as soon as the admin has read it. */
export function isRead(m: Pick<MessageRow, "read_at">) {
  return m.read_at != null;
}

export function MessagesPanel({ myId }: { myId: string }) {
  const { data } = useSuspenseQuery(messagesQuery);
  const queryClient = useQueryClient();
  const [subject, setSubject] = useState("");
  const [body, setBody] = useState("");
  const [busy, setBusy] = useState(false);
  const mine = data.filter((m) => m.sender_id === myId);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    if (!subject.trim() || !body.trim()) return void toast.error("موضوع و متن پیام را بنویسید");
    setBusy(true);
    const { error } = await supabase.from("messages").insert({ sender_id: myId, subject: subject.trim().slice(0, 150), body: body.trim().slice(0, 4000) });
    setBusy(false);
    if (error) return void toast.error("ارسال پیام انجام نشد. دوباره تلاش کنید.");
    setSubject("");
    setBody("");
    await queryClient.invalidateQueries({ queryKey: ["messages"] });
    toast.success("پیام برای مدیر ارسال شد");
  }

  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_1.2fr]">
      <form onSubmit={onSubmit} className="h-fit space-y-4 rounded-3xl border bg-card p-5 shadow-soft sm:p-6">
        <h2 className="flex items-center gap-2 font-bold"><Send className="h-5 w-5 text-primary" /> پیام جدید به مدیر</h2>
        <div className="space-y-2"><Label htmlFor="msg-subject">موضوع</Label><Input id="msg-subject" value={subject} maxLength={150} onChange={(e) => setSubject(e.target.value)} className="h-11 rounded-xl" /></div>
        <div className="space-y-2"><Label htmlFor="msg-body">متن پیام</Label><Textarea id="msg-body" rows={6} value={body} maxLength={4000} onChange={(e) => setBody(e.target.value)} className="rounded-xl" /></div>
        <Button type="submit" variant="hero" size="lg" className="w-full" disabled={busy}>{busy ? <Loader2 className="animate-spin" /> : <Send />} ارسال پیام</Button>
      </form>
      <section>
        <h2 className="mb-4 font-bold">پیام‌های ارسالی من</h2>
        {mine.length ? (
          <ul className="space-y-3">
            {mine.map((m) => (
              <li key={m.id} className={`rounded-2xl border p-4 transition-colors ${isRead(m) ? "border-success/40 bg-success/10" : "bg-card"}`}>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-bold">{m.subject}</span>
                  {isRead(m) ? (
                    <span className="inline-flex items-center gap-1 rounded-full bg-success px-2.5 py-1 text-xs font-bold text-success-foreground"><CheckCheck className="h-3.5 w-3.5" /> مدیر خواند</span>
                  ) : (
                    <span className="inline-flex items-center gap-1 rounded-full bg-muted px-2.5 py-1 text-xs text-muted-foreground"><Clock className="h-3.5 w-3.5" /> در انتظار خواندن</span>
                  )}
                </div>
                <p className="mt-2 whitespace-pre-wrap break-words text-sm leading-7">{m.body}</p>
                <div className="mt-2 text-xs text-muted-foreground">{messageDate(m.created_at)}</div>
                {m.reply ? <div className="mt-3 rounded-xl bg-card p-3 text-sm leading-7"><b className="text-primary">پاسخ مدیر: </b>{m.reply}</div> : null}
              </li>
            ))}
          </ul>
        ) : (
          <EmptyState icon={MessageSquareText} title="هنوز پیامی نفرستاده‌اید" text="پیام شما پس از خوانده شدن توسط مدیر سبز می‌شود." />
        )}
      </section>
    </div>
  );
}
