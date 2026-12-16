import { createFileRoute, Outlet } from "@tanstack/react-router";
import { useQuery, useSuspenseQuery } from "@tanstack/react-query";
import { Award, Bus, Calculator, CalendarClock, ClipboardList, LayoutDashboard, MessageSquareText, Route as RouteIcon, Send, Settings, ShieldCheck, Plane, UserCircle, Users, UsersRound } from "lucide-react";
import { AppShell, type NavItem } from "@/components/app/AppShell";
import { requireRole } from "@/lib/guards";
import { meQuery, unreadMessagesQuery } from "@/lib/queries";

export const Route = createFileRoute("/_authenticated/admin")({
  beforeLoad: ({ context }) => requireRole(context.queryClient, "admin"),
  component: AdminLayout,
});

const NAV: NavItem[] = [
  { to: "/admin", label: "داشبورد", icon: LayoutDashboard, exact: true, section: "نمای کلی" },
  { to: "/admin/planning", label: "چینش هوشمند", icon: RouteIcon, section: "عملیات و سفر" },
  { to: "/admin/missions", label: "مأموریت‌ها", icon: CalendarClock, section: "عملیات و سفر" },
  { to: "/admin/standby", label: "در اختیار", icon: ClipboardList, section: "عملیات و سفر" },
  { to: "/admin/flights", label: "پروازها", icon: Plane, section: "عملیات و سفر" },
  { to: "/admin/drivers", label: "مدیریت رانندگان", icon: Users, section: "افراد و ناوگان" },
  { to: "/admin/employees", label: "مدیریت کارکنان", icon: UsersRound, section: "افراد و ناوگان" },
  { to: "/admin/vehicles", label: "خودروها", icon: Bus, section: "افراد و ناوگان" },
  { to: "/admin/documents", label: "بیمه و مدارک", icon: ShieldCheck, section: "افراد و ناوگان" },
  { to: "/admin/accounting", label: "حسابداری رانندگان", icon: Calculator, section: "مالی و پشتیبانی" },
  { to: "/admin/rewards", label: "پاداش و جریمه", icon: Award, section: "مالی و پشتیبانی" },
  { to: "/admin/messages", label: "پیام‌ها", icon: MessageSquareText, section: "مالی و پشتیبانی" },
  { to: "/admin/sms", label: "سامانهٔ پیامک", icon: Send, section: "مالی و پشتیبانی" },
  { to: "/admin/settings", label: "تنظیمات شرکت", icon: Settings, section: "تنظیمات" },
  { to: "/admin/account", label: "حساب کاربری", icon: UserCircle, section: "تنظیمات" },
];

function AdminLayout() {
  const { data: me } = useSuspenseQuery(meQuery);
  const { data: unread } = useQuery(unreadMessagesQuery);
  if (!me) return null;
  const nav = NAV.map((n) => (n.to === "/admin/messages" && unread ? { ...n, badge: unread } : n));
  return (
    <AppShell me={me} nav={nav}>
      <Outlet />
    </AppShell>
  );
}
