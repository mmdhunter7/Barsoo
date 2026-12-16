import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useState, type FormEvent } from "react";
import { Bus, Eye, EyeOff, KeyRound, Loader2, LogIn, ShieldCheck, User, UsersRound } from "lucide-react";
import { toast } from "sonner";
import { useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { AuthLayout } from "@/components/app/AuthLayout";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { isValidUsername, ROLE_HOME, ROLE_LABEL, toEnDigits, usernameToEmail, type AppRole } from "@/lib/fa";
import { cn } from "@/lib/utils";
import { meQuery } from "@/lib/queries";
import { ALIVE_KEY, REMEMBER_KEY } from "@/lib/session";

export const Route = createFileRoute("/login")({
  head: () => ({
    meta: [
      { title: "ورود به سامانه | مهندسی برسو" },
      { name: "description", content: "ورود مدیران، رانندگان و کارکنان به سامانه حمل‌ونقل برسو." },
      { property: "og:title", content: "ورود به سامانه | مهندسی برسو" },
      { property: "og:description", content: "ورود با نام کاربری اختصاصی به سامانه برسو." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: LoginPage,
});

const PANELS: { role: AppRole; label: string; hint: string; icon: typeof User }[] = [
  { role: "admin", label: "مدیر", hint: "پنل مدیریت: چینش، ماموریت‌ها، رانندگان و کارکنان", icon: ShieldCheck },
  { role: "driver", label: "راننده", hint: "پنل راننده: سرویس و ماموریت‌های من", icon: Bus },
  { role: "employee", label: "کارمند", hint: "پنل کارکنان: سرویس رفت و برگشت من", icon: UsersRound },
];

function LoginPage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [panel, setPanel] = useState<AppRole>("admin");
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [show, setShow] = useState(false);
  const [remember, setRemember] = useState(true);
  const [loading, setLoading] = useState(false);
  const [needsSetup, setNeedsSetup] = useState(false);

  useEffect(() => {
    void supabase.rpc("admin_exists").then(({ data, error }) => {
      setNeedsSetup(!error && data === false);
      if (!error && data === false) void navigate({ to: '/setup', replace: true });
    });
    void queryClient.fetchQuery(meQuery).then((me) => {
      if (me) void navigate({ to: ROLE_HOME[me.role] });
    });
  }, [navigate, queryClient]);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    if (!isValidUsername(username)) {
      toast.error("نام کاربری معتبر نیست");
      return;
    }
    if (!password) {
      toast.error("رمز عبور را وارد کنید");
      return;
    }
    setLoading(true);
    localStorage.setItem(REMEMBER_KEY, remember ? "1" : "0");
    sessionStorage.setItem(ALIVE_KEY, "1");
    // Persian-keyboard digits in the password are normalized (usernames already are).
    const { error } = await supabase.auth.signInWithPassword({ email: usernameToEmail(username), password: toEnDigits(password) });
    if (error) {
      setLoading(false);
      if (/fetch|network/i.test(error.message)) {
        toast.error("ارتباط با سرور برقرار نشد؛ صفحه را تازه‌سازی کنید (Ctrl+Shift+R) و دوباره تلاش کنید.");
      } else {
        toast.error(/banned/i.test(error.message) ? "حساب شما غیرفعال شده است. با مدیر سیستم تماس بگیرید." : "نام کاربری یا رمز عبور اشتباه است");
      }
      return;
    }
    const me = await queryClient.fetchQuery({ ...meQuery, staleTime: 0 });
    setLoading(false);
    if (!me) {
      toast.error("برای این حساب نقشی تعریف نشده است");
      await supabase.auth.signOut();
      return;
    }
    if (!me.profile.is_active) {
      toast.error("حساب شما غیرفعال شده است");
      await supabase.auth.signOut();
      return;
    }
    if (me.role !== panel) {
      toast.error(`این حساب مربوط به پنل «${ROLE_LABEL[me.role]}» است؛ از همان پنل وارد شوید.`);
      setPanel(me.role);
      await supabase.auth.signOut();
      return;
    }
    toast.success(`خوش آمدید، ${me.profile.full_name}`);
    void navigate({ to: ROLE_HOME[me.role] });
  }

  return (
    <AuthLayout title="ورود به سامانه" subtitle="با نام کاربری و رمز عبوری که مدیر سیستم به شما داده وارد شوید.">
      <div role="tablist" aria-label="انتخاب پنل ورود" className="mb-6 grid grid-cols-3 gap-2">
        {PANELS.map((p) => (
          <button
            key={p.role}
            type="button"
            role="tab"
            aria-selected={panel === p.role}
            onClick={() => setPanel(p.role)}
            className={cn(
              "flex flex-col items-center gap-2 rounded-2xl border px-2 py-3 text-sm font-bold transition",
              panel === p.role ? "border-primary bg-gradient-brand text-primary-foreground shadow-elegant" : "bg-card text-muted-foreground hover:border-primary hover:text-primary",
            )}
          >
            <p.icon className="h-6 w-6" />
            {p.label}
          </button>
        ))}
      </div>
      <p className="mb-5 rounded-xl bg-accent/60 px-4 py-2.5 text-sm text-accent-foreground">{PANELS.find((p) => p.role === panel)?.hint}</p>
      <form onSubmit={onSubmit} className="space-y-5">
        <div className="space-y-2">
          <Label htmlFor="username">نام کاربری یا شناسه کاربری</Label>
          <div className="relative">
            <User className="absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input id="username" dir="ltr" autoComplete="username" value={username} onChange={(e) => setUsername(e.target.value)} className="h-12 rounded-xl pr-10 text-left" placeholder="username" />
          </div>
        </div>
        <div className="space-y-2">
          <Label htmlFor="password">رمز عبور</Label>
          <div className="relative">
            <KeyRound className="absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input id="password" dir="ltr" type={show ? "text" : "password"} autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} className="h-12 rounded-xl px-10 text-left" />
            <button type="button" onClick={() => setShow((s) => !s)} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground" aria-label={show ? "پنهان کردن رمز" : "نمایش رمز"}>
              {show ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
            </button>
          </div>
        </div>
        <div className="flex items-center justify-between gap-3">
          <label className="flex cursor-pointer items-center gap-2 text-sm">
            <Checkbox checked={remember} onCheckedChange={(v) => setRemember(v === true)} /> مرا به خاطر بسپار
          </label>
          <ForgotPassword />
        </div>
        <Button type="submit" variant="hero" size="xl" className="w-full" disabled={loading}>
          {loading ? <Loader2 className="animate-spin" /> : <LogIn />} ورود به پنل {PANELS.find((p) => p.role === panel)?.label}
        </Button>
      </form>
      {needsSetup ? (
        <div className="mt-8 rounded-2xl border border-dashed border-primary/40 bg-accent/50 p-4 text-sm">
          هنوز مدیر سیستمی تعریف نشده است.{" "}
          <Link to="/setup" className="font-bold text-primary underline-offset-4 hover:underline">
            ایجاد حساب مدیر اصلی
          </Link>
        </div>
      ) : null}
    </AuthLayout>
  );
}

function ForgotPassword() {
  return (
    <Dialog>
      <DialogTrigger asChild>
        <button type="button" className="text-sm font-semibold text-primary hover:underline">
          رمز عبور را فراموش کرده‌اید؟
        </button>
      </DialogTrigger>
      <DialogContent dir="rtl">
        <DialogHeader className="text-right sm:text-right">
          <DialogTitle>بازیابی رمز عبور</DialogTitle>
          <DialogDescription className="leading-8">
            حساب‌های سامانه برسو توسط مدیر سیستم ساخته می‌شوند. برای تعیین رمز جدید با مدیر سیستم تماس بگیرید؛ مدیر می‌تواند از
            بخش مدیریت رانندگان یا کارکنان، رمز تازه‌ای برای شما ثبت کند و پس از ورود می‌توانید آن را از بخش «حساب کاربری» تغییر
            دهید.
          </DialogDescription>
        </DialogHeader>
      </DialogContent>
    </Dialog>
  );
}
