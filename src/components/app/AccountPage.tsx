import { useRef, useState, type FormEvent } from "react";
import { useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { Camera, KeyRound, Loader2, Phone, Save } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { PageHeader } from "@/components/app/AppShell";
import { UserAvatar } from "@/components/app/UserAvatar";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { uploadAvatar } from "@/hooks/use-avatar-url";
import { ROLE_LABEL, formatJalali, toEnDigits, toFaDigits, usernameToEmail } from "@/lib/fa";
import { meQuery } from "@/lib/queries";
import { readError } from "@/lib/errors";

export function AccountPage() {
  const { data: me } = useSuspenseQuery(meQuery);
  const queryClient = useQueryClient();
  const fileRef = useRef<HTMLInputElement>(null);
  const [phone, setPhone] = useState(me?.profile.phone ?? "");
  const [savingPhone, setSavingPhone] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [pw, setPw] = useState({ current: "", next: "", confirm: "" });
  const [savingPw, setSavingPw] = useState(false);

  if (!me) return null;

  async function onAvatar(file: File | undefined) {
    if (!file || !me) return;
    setUploading(true);
    try {
      const path = await uploadAvatar(file, me.id);
      const { error } = await supabase.from("profiles").update({ avatar_url: path }).eq("id", me.id);
      if (error) throw error;
      await queryClient.invalidateQueries({ queryKey: ["me"] });
      toast.success("تصویر پروفایل به‌روز شد");
    } catch (err) {
      toast.error(readError(err));
    } finally {
      setUploading(false);
    }
  }

  async function savePhone(e: FormEvent) {
    e.preventDefault();
    if (!me) return;
    setSavingPhone(true);
    const { error } = await supabase.from("profiles").update({ phone: phone.trim() || null }).eq("id", me.id);
    setSavingPhone(false);
    if (error) return void toast.error(error.message);
    await queryClient.invalidateQueries({ queryKey: ["me"] });
    toast.success("شماره تماس ذخیره شد");
  }

  async function changePassword(e: FormEvent) {
    e.preventDefault();
    if (!me) return;
    if (pw.next.length < 6) return void toast.error("رمز جدید حداقل ۶ کاراکتر باشد");
    if (pw.next !== pw.confirm) return void toast.error("تکرار رمز جدید یکسان نیست");
    setSavingPw(true);
    const check = await supabase.auth.signInWithPassword({ email: usernameToEmail(me.profile.username), password: toEnDigits(pw.current) });
    if (check.error) {
      setSavingPw(false);
      return void toast.error("رمز عبور فعلی اشتباه است");
    }
    const { error } = await supabase.auth.updateUser({ password: toEnDigits(pw.next) });
    setSavingPw(false);
    if (error) return void toast.error(error.message);
    setPw({ current: "", next: "", confirm: "" });
    toast.success("رمز عبور تغییر کرد");
  }

  return (
    <div className="mx-auto max-w-4xl">
      <PageHeader title="حساب کاربری" description="اطلاعات حساب، تصویر پروفایل و رمز عبور خود را مدیریت کنید." />
      <div className="grid gap-6 lg:grid-cols-[1fr_1.3fr]">
        <section className="rounded-3xl border bg-card p-6 text-center shadow-soft">
          <div className="relative mx-auto w-fit">
            <UserAvatar path={me.profile.avatar_url} name={me.profile.full_name} className="h-28 w-28 text-2xl" />
            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              className="absolute bottom-0 left-0 grid h-10 w-10 place-items-center rounded-full bg-gradient-brand text-primary-foreground shadow-elegant"
              aria-label="تغییر تصویر"
            >
              {uploading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Camera className="h-4 w-4" />}
            </button>
            <input ref={fileRef} type="file" accept="image/*" className="hidden" onChange={(e) => onAvatar(e.target.files?.[0])} />
          </div>
          <h2 className="mt-4 text-xl font-bold">{me.profile.full_name}</h2>
          <p className="text-sm text-muted-foreground">{ROLE_LABEL[me.role]}</p>
          <dl className="mt-6 space-y-3 text-right text-sm">
            <Row k="نام کاربری" v={me.profile.username} ltr />
            <Row k="کد پرسنلی" v={toFaDigits(me.profile.personnel_id) || "—"} />
            <Row k="عضویت از" v={formatJalali(me.profile.created_at)} />
          </dl>
        </section>

        <div className="space-y-6">
            <form onSubmit={savePhone} className="rounded-3xl border bg-card p-6 shadow-soft">
              <h3 className="flex items-center gap-2 font-bold"><Phone className="h-4 w-4 text-primary" /> شماره تماس</h3>
              <div className="mt-4 flex gap-3">
                <Input dir="ltr" value={phone} onChange={(e) => setPhone(e.target.value)} className="h-11 rounded-xl text-left" placeholder="09xxxxxxxxx" />
                <Button type="submit" variant="soft" size="lg" disabled={savingPhone}>
                  {savingPhone ? <Loader2 className="animate-spin" /> : <Save />} ذخیره
                </Button>
              </div>
            </form>

          <form onSubmit={changePassword} className="space-y-4 rounded-3xl border bg-card p-6 shadow-soft">
            <h3 className="flex items-center gap-2 font-bold"><KeyRound className="h-4 w-4 text-primary" /> تغییر رمز عبور</h3>
            <PwField label="رمز عبور فعلی" value={pw.current} onChange={(v) => setPw({ ...pw, current: v })} auto="current-password" />
            <PwField label="رمز عبور جدید" value={pw.next} onChange={(v) => setPw({ ...pw, next: v })} auto="new-password" />
            <PwField label="تکرار رمز جدید" value={pw.confirm} onChange={(v) => setPw({ ...pw, confirm: v })} auto="new-password" />
            <Button type="submit" variant="hero" size="lg" disabled={savingPw}>
              {savingPw ? <Loader2 className="animate-spin" /> : <KeyRound />} تغییر رمز
            </Button>
          </form>
        </div>
      </div>
    </div>
  );
}

function Row({ k, v, ltr }: { k: string; v: string; ltr?: boolean }) {
  return (
    <div className="flex items-center justify-between gap-3 rounded-xl bg-muted px-4 py-2.5">
      <dt className="text-muted-foreground">{k}</dt>
      <dd className="font-semibold" dir={ltr ? "ltr" : undefined}>{v}</dd>
    </div>
  );
}

function PwField({ label, value, onChange, auto }: { label: string; value: string; onChange: (v: string) => void; auto: string }) {
  return (
    <div className="space-y-2">
      <Label>{label}</Label>
      <Input type="password" dir="ltr" autoComplete={auto} value={value} onChange={(e) => onChange(e.target.value)} className="h-11 rounded-xl text-left" required />
    </div>
  );
}
