import { createFileRoute, Outlet } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { Award, LayoutDashboard, MessageSquareText, UserCircle } from "lucide-react";
import { AppShell, type NavItem } from "@/components/app/AppShell";
import { requireRole } from "@/lib/guards";
import { meQuery } from "@/lib/queries";

export const Route = createFileRoute("/_authenticated/employee")({
  beforeLoad: ({ context }) => requireRole(context.queryClient, "employee"),
  component: EmployeeLayout,
});

const NAV: NavItem[] = [
  { to: "/employee", label: "پیشخوان من", icon: LayoutDashboard, exact: true },
  { to: "/employee/rewards", label: "پاداش و جریمه", icon: Award },
  { to: "/employee/messages", label: "پیام به مدیر", icon: MessageSquareText },
  { to: "/employee/account", label: "حساب کاربری", icon: UserCircle },
];

function EmployeeLayout() {
  const { data: me } = useSuspenseQuery(meQuery);
  if (!me) return null;
  return (
    <AppShell me={me} nav={NAV}>
      <Outlet />
    </AppShell>
  );
}
