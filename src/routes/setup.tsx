import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useState, type FormEvent } from "react";
import { useQueryClient } from '@tanstack/react-query';
import { Loader2, ShieldCheck } from "lucide-react";
import { toast } from "sonner";
import { useServerFn } from "@tanstack/react-start";
import { supabase } from "@/integrations/supabase/client";
import { AuthLayout } from "@/components/app/AuthLayout";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { bootstrapAdmin } from "@/lib/users.functions";
import { usernameToEmail } from "@/lib/fa";
import { readError } from "@/lib/errors";
import { ALIVE_KEY, REMEMBER_KEY } from '@/lib/session';
import { meQuery } from '@/lib/queries';

export const Route = createFileRoute("/setup")({
  head: () => ({
    meta: [
      { title: "راه‌اندازی اولیه | مهندسی برسو" },
      { name: "description", content: "ایجاد حساب مدیر اصلی سامانه حمل‌ونقل برسو." },
      { property: "og:title", content: "راه‌اندازی اولیه | مهندسی برسو" },
      { property: "og:description", content: "ایجاد حساب مدیر اصلی سامانه برسو." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: SetupPage,
});

function SetupPage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const create = useServerFn(bootstrapAdmin);
  const [exists, setExists] = useState<boolean | null>(null);
  const [statusError, setStatusError] = useState(false);
  const [form, setForm] = useState({ fullName: "", username: "", password: "", confirm: "", setupCode: "" });
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    void supabase.rpc("admin_exists").then(({ data, error }) => {
      if (error || typeof data !== 'boolean') { setStatusError(true); return; }
      setExists(data);
    });
  }, []);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    if (form.password !== form.confirm) {
      toast.error("تکرار رمز عبور یکسان نیست");
      return;
    }
    setLoading(true);
    try {
      await create({ data: { fullName: form.fullName, username: form.username, password: form.password, setupCode: form.setupCode } });
      setExists(true);
      localStorage.setItem(REMEMBER_KEY, '1');
      sessionStorage.setItem(ALIVE_KEY, '1');
      const { error } = await supabase.auth.signInWithPassword({ email: usernameToEmail(form.username), password: form.password });
      if (error) { toast.success('حساب ساخته شد؛ از صفحه ورود وارد شوید'); return; }
      await queryClient.invalidateQueries({ queryKey: meQuery.queryKey });
      toast.success("حساب مدیر اصلی ساخته شد");
      void navigate({ to: "/admin" });
    } catch (err) {
      toast.error(readError(err));
    } finally {
      setLoading(false);
    }
  }

  if (exists) {
    return (
      <AuthLayout title="راه‌اندازی انجام شده است" subtitle="مدیر اصلی سامانه قبلاً تعریف شده است.">
        <Button asChild variant="hero" size="xl" className="w-full">
          <Link to="/login">رفتن به صفحه ورود</Link>
        </Button>
      </AuthLayout>
    );
  }

  return (
    <AuthLayout title="ایجاد حساب مدیر اصلی" subtitle="مشخصات مدیر اصلی و کد خصوصی راه‌اندازی را وارد کنید.">
      <form onSubmit={onSubmit} className="space-y-4">
        {statusError ? <p role="alert" className="text-sm text-destructive">بررسی وضعیت سامانه انجام نشد؛ صفحه را تازه کنید.</p> : null}
        <Field label="نام و نام خانوادگی" value={form.fullName} onChange={(v) => setForm({ ...form, fullName: v })} />
        <Field label="نام کاربری (حروف لاتین)" ltr value={form.username} onChange={(v) => setForm({ ...form, username: v })} />
        <Field label="رمز عبور" ltr type="password" value={form.password} onChange={(v) => setForm({ ...form, password: v })} />
        <Field label="تکرار رمز عبور" ltr type="password" value={form.confirm} onChange={(v) => setForm({ ...form, confirm: v })} />
        <Field label="کد راه‌اندازی" ltr type="password" value={form.setupCode} onChange={(v) => setForm({ ...form, setupCode: v })} />
        <Button type="submit" variant="hero" size="xl" className="w-full" disabled={loading || exists === null}>
          {loading ? <Loader2 className="animate-spin" /> : <ShieldCheck />} ایجاد حساب مدیر
        </Button>
      </form>
    </AuthLayout>
  );
}

function Field({ label, value, onChange, ltr, type = "text" }: { label: string; value: string; onChange: (v: string) => void; ltr?: boolean; type?: string }) {
  const id = label;
  return (
    <div className="space-y-2">
      <Label htmlFor={id}>{label}</Label>
      <Input id={id} type={type} autoComplete={type === 'password' ? 'new-password' : 'off'} minLength={label === 'کد راه‌اندازی' ? 8 : type === 'password' ? 6 : undefined} dir={ltr ? "ltr" : "rtl"} value={value} onChange={(e) => onChange(e.target.value)} className={`h-12 rounded-xl ${ltr ? "text-left" : ""}`} required />
    </div>
  );
}
