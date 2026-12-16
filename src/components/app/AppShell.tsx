import { useEffect, useState, type ReactNode } from "react";
import { Link, useNavigate, useRouterState, type LinkProps } from "@tanstack/react-router";
import { LogOut, Menu, PanelRightClose, type LucideIcon } from "lucide-react";
import { useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Brand } from "@/components/brand/Logo";
import { UserAvatar } from "@/components/app/UserAvatar";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { ROLE_LABEL, formatJalali, toFaDigits } from "@/lib/fa";
import type { Me } from "@/lib/queries";
import { cn } from "@/lib/utils";
import { UndoTray } from "@/components/app/UndoTray";
import { DocumentAlerts } from "@/components/app/DocumentAlerts";

export type NavItem = { to: NonNullable<LinkProps["to"]>; label: string; icon: LucideIcon; exact?: boolean; badge?: number; section?: string };

const MENU_KEY = "barsoo.menu.collapsed";

export function AppShell({ me, nav, children }: { me: Me; nav: NavItem[]; children: ReactNode }) {
  const [open, setOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(false);
  useEffect(() => {
    setCollapsed(window.localStorage.getItem(MENU_KEY) === "1");
  }, []);
  function toggleDesktop() {
    setCollapsed((c) => {
      window.localStorage.setItem(MENU_KEY, c ? "0" : "1");
      return !c;
    });
  }
  return (
    <div className="flex min-h-screen w-full bg-background">
      <aside className={cn("sticky top-0 hidden h-screen w-72 shrink-0 flex-col border-l border-sidebar-border bg-sidebar bg-gradient-sidebar text-sidebar-foreground", !collapsed && "lg:flex")}>
        <SidebarBody me={me} nav={nav} />
      </aside>
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 grid grid-cols-[minmax(0,1fr)_auto] items-center gap-4 border-b bg-background/80 px-4 py-2.5 backdrop-blur-xl sm:px-6">
          <div className="flex min-w-0 items-center gap-3">
            <Sheet open={open} onOpenChange={setOpen}>
              <SheetTrigger asChild>
                <Button variant="ghost" size="icon" className="lg:hidden" aria-label="منو">
                  <Menu />
                </Button>
              </SheetTrigger>
              <SheetContent side="right" className="w-64 border-0 bg-sidebar bg-gradient-sidebar p-0 text-sidebar-foreground [&>button]:left-4 [&>button]:right-auto [&>button]:grid [&>button]:h-8 [&>button]:w-8 [&>button]:place-items-center [&>button]:bg-sidebar-accent">
                <SheetTitle className="sr-only">منوی اصلی</SheetTitle>
                <SidebarBody me={me} nav={nav} onNavigate={() => setOpen(false)} />
              </SheetContent>
            </Sheet>
            <Button variant="ghost" size="icon" className="hidden lg:inline-flex" aria-label={collapsed ? "باز کردن منو" : "بستن منو"} aria-expanded={!collapsed} onClick={toggleDesktop}>
              {collapsed ? <Menu /> : <PanelRightClose />}
            </Button>
            <span className="truncate text-sm text-muted-foreground">{formatJalali(new Date(), { weekday: "long", year: "numeric", month: "long", day: "numeric" })}</span>
          </div>
          <div className="flex items-center gap-3">
            {me.role === "admin" ? <DocumentAlerts /> : null}
            <div className="hidden text-left sm:block">
              <div className="text-sm font-bold">{me.profile.full_name}</div>
              <div className="text-xs text-muted-foreground">{ROLE_LABEL[me.role]}</div>
            </div>
            <UserAvatar path={me.profile.avatar_url} name={me.profile.full_name} />
          </div>
        </header>
        {me.role === "admin" ? <UndoTray /> : null}
        <main className="mx-auto w-full min-w-0 max-w-7xl flex-1 px-4 py-5 sm:px-6 sm:py-6">{children}</main>
      </div>
    </div>
  );
}

function SidebarBody({ me, nav, onNavigate }: { me: Me; nav: NavItem[]; onNavigate?: () => void }) {
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const groups = nav.reduce<Array<{ title: string; items: NavItem[] }>>((all, item) => {
    const title = item.section ?? "منوی اصلی";
    const existing = all.find((group) => group.title === title);
    if (existing) existing.items.push(item);
    else all.push({ title, items: [item] });
    return all;
  }, []);

  async function logout() {
    await supabase.auth.signOut();
    queryClient.clear();
    void navigate({ to: "/login" });
  }

  return (
    <div className="flex h-full flex-col">
      <div className={cn("px-5 py-5", onNavigate && "pt-16")}>
        <Link to="/" onClick={onNavigate}>
          <Brand />
        </Link>
      </div>
      <div className="mx-4 mb-4 rounded-2xl bg-sidebar-accent px-4 py-3 text-xs">
        <span className="text-sidebar-foreground/60">نقش شما: </span>
        <span className="font-bold text-sidebar-primary">{ROLE_LABEL[me.role]}</span>
      </div>
      <nav className="flex-1 overflow-y-auto px-3 pb-4">
        <div className="space-y-5">
          {groups.map((group) => (
            <div key={group.title}>
              <p className="mb-2 px-3 text-[10px] font-black tracking-wide text-sidebar-foreground/45">{group.title}</p>
              <div className="space-y-1">
                {group.items.map((item) => {
                  const active = item.exact ? pathname === item.to : pathname === item.to || pathname.startsWith(`${item.to}/`);
                  return (
                    <Link
                      key={item.to}
                      to={item.to}
                      onClick={onNavigate}
                      className={cn(
                        "group relative flex items-center gap-3 rounded-xl border px-3 py-2.5 text-[13px] font-medium transition-all",
                        active ? "border-primary/20 bg-gradient-brand text-primary-foreground shadow-elegant" : "border-transparent text-sidebar-foreground/75 hover:border-sidebar-border hover:bg-sidebar-accent hover:text-sidebar-accent-foreground",
                      )}
                    >
                      <span className={cn("grid h-7 w-7 shrink-0 place-items-center rounded-lg", active ? "bg-primary-foreground/15" : "bg-sidebar-accent text-sidebar-primary group-hover:bg-background")}><item.icon className="h-4 w-4" /></span>
                      <span className="flex-1">{item.label}</span>
                      {item.badge ? <span className="grid h-5 min-w-5 place-items-center rounded-full bg-warning px-1.5 text-[11px] font-black text-warning-foreground">{toFaDigits(item.badge)}</span> : null}
                    </Link>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      </nav>
      <div className="p-4">
        <button onClick={logout} className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-[13px] text-sidebar-foreground/75 transition hover:bg-destructive/20 hover:text-sidebar-accent-foreground">
          <LogOut className="h-4 w-4" /> خروج از حساب
        </button>
      </div>
    </div>
  );
}

export function PageHeader({ title, description, actions }: { title: string; description?: string; actions?: ReactNode }) {
  return (
    <div className="mb-5 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
      <div className="min-w-0">
        <h1 className="text-xl font-black sm:text-2xl">{title}</h1>
        {description ? <p className="mt-1 text-sm text-muted-foreground">{description}</p> : null}
      </div>
      {actions ? <div className="flex shrink-0 flex-wrap gap-2">{actions}</div> : null}
    </div>
  );
}

export function StatCard({ label, value, icon: Icon, tone = "bg-gradient-brand", hint, action }: { label: string; value: string; icon: LucideIcon; tone?: string; hint?: string; action?: ReactNode }) {
  return (
    <div className="relative overflow-hidden rounded-2xl border bg-card p-4 shadow-soft">
      <div className="relative flex items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="text-xs text-muted-foreground">{label}</div>
          <div className="mt-1 break-words text-xl font-black">{value}</div>
          {hint ? <div className="mt-1 text-xs text-muted-foreground">{hint}</div> : null}
          {action ? <div className="mt-2">{action}</div> : null}
        </div>
        <span className={cn("grid h-8 w-8 shrink-0 place-items-center rounded-lg", tone)}>
          <Icon className="h-4 w-4 text-primary-foreground" />
        </span>
      </div>
    </div>
  );
}

export function EmptyState({ icon: Icon, title, text, action }: { icon: LucideIcon; title: string; text: string; action?: ReactNode }) {
  return (
    <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed bg-card px-6 py-10 text-center">
      <span className="grid h-11 w-11 place-items-center rounded-2xl bg-gradient-brand-soft">
        <Icon className="h-5 w-5 text-primary" />
      </span>
      <h3 className="mt-4 font-bold">{title}</h3>
      <p className="mt-2 max-w-md text-sm text-muted-foreground">{text}</p>
      {action ? <div className="mt-6">{action}</div> : null}
    </div>
  );
}
