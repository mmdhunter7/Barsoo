import { createFileRoute, Outlet } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { Award, LayoutDashboard, MessageSquareText, UserCircle } from "lucide-react";
import { AppShell, type NavItem } from "@/components/app/AppShell";
import { requireRole } from "@/lib/guards";
import { meQuery } from "@/lib/queries";

export const Route = createFileRoute("/_authenticated/driver")({
  beforeLoad: ({ context }) => requireRole(context.queryClient, "driver"),
  component: DriverLayout,
});

const NAV: NavItem[] = [
  { to: "/driver", label: "پیشخوان راننده", icon: LayoutDashboard, exact: true },
  { to: "/driver/rewards", label: "پاداش و جریمه", icon: Award },
  { to: "/driver/messages", label: "پیام به مدیر", icon: MessageSquareText },
  { to: "/driver/account", label: "حساب کاربری", icon: UserCircle },
];

function DriverLayout() {
  const { data: me } = useSuspenseQuery(meQuery);
  if (!me) return null;
  return (
    <AppShell me={me} nav={NAV}>
      <Outlet />
    </AppShell>
  );
}
