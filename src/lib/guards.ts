import { redirect } from "@tanstack/react-router";
import type { QueryClient } from "@tanstack/react-query";
import { meQuery, type Me } from "@/lib/queries";
import { ROLE_HOME, type AppRole } from "@/lib/fa";

/** Sends a signed-in user to their own panel when they open another role's area. UI only; data access is enforced by the database. */
export async function requireRole(queryClient: QueryClient, role: AppRole): Promise<Me> {
  const me = await queryClient.ensureQueryData(meQuery);
  if (!me || !me.profile.is_active) throw redirect({ to: "/login" });
  if (me.role !== role) throw redirect({ to: ROLE_HOME[me.role] });
  return me;
}
