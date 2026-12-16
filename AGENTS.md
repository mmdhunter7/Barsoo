<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.

## What Lovable manages

Rules outside this block are the project's own. Change the pieces below in
Lovable, not by hand. With the [Lovable MCP](https://mcp.lovable.dev)
connected, `send_message` asks Lovable to do it; otherwise ask the user to
use the editor.

- **Database.** Do not add or edit `supabase/migrations/` or `drizzle/`.
  Ask Lovable to change the schema.
- **Generated files.** Do not edit a file whose header says it is automatically
  generated.
- **AI gateway.** Keep model calls on Lovable's gateway, and keep
  `LOVABLE_API_KEY` out of browser code.
- **Connectors.** Lovable provides native connectors. `list_connectors` shows
  which are enabled; `add_connector` only returns the dashboard link. When a
  connector is enabled, calls go through the connector gateway and need
  `LOVABLE_API_KEY`. When Lovable does not provide one, users can bring their
  own key and store it in Secrets.
- **Secrets.** Lovable manages them. Do not put secret values in the repo.
<!-- LOVABLE:END -->
## Project rules
- Accounts are username-only: auth calls use `usernameToEmail()` from `src/lib/fa.ts`; never ask users for an email. Why: admins assign credentials and public signup is disabled.
- Creating, editing and deactivating drivers/employees goes through admin-checked server functions in `src/lib/users.functions.ts` (service-role client loaded inside the handler). Why: they also change auth accounts.
- Roles live only in `public.user_roles`; role panels (`/admin`, `/driver`, `/employee`) redirect via `requireRole()` in `src/lib/guards.ts`, while RLS enforces data access. Why: UI guards are not security.
- Role checks require an active profile and only reveal self roles or roles to active admins; account status changes use privileged account management. Why: stale sessions must not retain disabled privileges or reactivate themselves.
- First-admin setup requires the server-only private setup code; a service-only, transaction-locked RPC creates the profile and role atomically and refuses once any admin exists. Why: permit owner provisioning without public takeover or concurrent first-admin accounts.
- Privileged avatar cleanup accepts only the removed user's own folder and account/mission write errors use safe messages. Why: prevent cross-user deletion and internal detail disclosure.
- Profile photos are in the private `avatars` bucket; render them with `UserAvatar`/`useAvatarUrl` (signed links). Why: public buckets are blocked in this workspace.
- All UI text is Persian, layout is RTL, dates use `formatJalali()` and numbers `toFaDigits()`/`formatNumber()`. Why: Persian-only product.
- The public homepage is styled by `src/landing.css`, with every selector scoped under the `.bz` wrapper and loaded only from the index route head. Why: its hand-written CSS must not leak into the Tailwind-styled panels.
- Smart assignment (`admin.planning.tsx`) saves and publishes the plan automatically right after solving; the save button only stores later manual edits. Why: the user asked that the system's arrangement be saved without an extra step.
- Women get separate vehicles (`separateGroups` in `src/lib/vrp.ts`) by default when a shift's women riders reach `WOMEN_SEPARATE_THRESHOLD`; the admin can toggle it. Why: requested separate women's service when many women ride.
- Company contact details (phone, fax, email, postal code, head-office address) live in the `CONTACT` constant in `src/routes/index.tsx`. Why: one place to update.
- The founding year is written in the Persian calendar (۱۳۷۲), never 1993. Why: user preference.
- Standby uses an isolated snapshot table with admin-only update/delete policies and authenticated server functions; audit creation fields remain preserved. Why: administrators manage historical records without affecting operational transport.
- Admin history reads use indexed date/id keyset pagination with bounded batches. Why: old records remain reachable without loading the whole archive.
- Mission history filters its kind in the database before pagination; shared service queries remain unchanged. Why: dedicated mission pages must exclude service plans without hiding them from planning or passengers.
- Plate entry and rendering share LicensePlate components and a string parser, preserving the existing plate_number storage format. Why: editable segments and driver/vehicle views must stay consistent without changing existing records.
- Standby has its own protected admin route and sidebar entry, reusing the standby form/history components. Why: the hamburger menu must directly open standby without changing its existing storage rules.

- History folders filter driver IDs in the database before keyset pagination; use the shared JalaliDatePicker for all editable calendar dates. Why: each driver archive remains complete and the Persian calendar stores compatible ISO dates.
- Mission and standby registration starts inside a driver folder and validates folder ownership server-side; standby edits cannot change its driver. Why: records must remain in the correct driver's archive.
- Driver document alerts use an RLS-invoker view and Iran-local dates, with per-document lead times; admin-only panels poll alerts while open. Why: expiry warnings stay current without exposing private driver details.
- Flight travelers store both ticket legs and link through mission_stops; ticket files use private admin-only storage and short-lived signed downloads. Why: transport assignments retain passenger links without exposing tickets.
- History folder counts use grouped database views, and total queries are independent of date/page filters. Why: totals cover the full archive and deleted-driver standby folders remain reachable.
- Deletion and restoration RPCs use only static, allowlisted table statements and fail-closed active-admin checks; retain their existing signatures and server deadlines. Why: user input and stored deletion requests must never construct privileged SQL.
