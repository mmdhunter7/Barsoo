# Barsoo roadmap

## Dashboard and monthly driver accounting (current)
- [ ] Put «پروازها» on the dashboard and rename the previous flying-people labels
- [ ] Group and polish dashboard quick links and sidebar navigation
- [ ] Add per-driver Jalali monthly folders with fixed salary + mission fees + standby fees
- [ ] Save one statement per driver/month and provide Excel and print output
- [ ] Add concrete accounting tests, verify signed-in flows and commit

## Private first-administrator setup
- [x] Collect private setup code securely and protect first-admin provisioning with atomic registration
- [x] Open the main administrator creation form first when no admin exists; preserve normal login after setup
- [x] Nineteen tests pass; real temporary-admin creation, fresh-session login and closed setup verified; temporary account removed, desktop/mobile form checked and changes saved

## Selected deletion-function security request
- [x] Replace dynamic deletion/restoration commands with static allowlisted statements and fail-closed active-admin checks
- [x] Verify database permissions, six-second restoration and denied access with rolled-back database regression fixtures; four existing tests pass, basic rescan clears both selected findings and finding statuses are updated

## Selected security fixes
- [x] Protect administrator setup, inactive-account permissions and role lookup
- [x] Restrict settings access to active application roles
- [ ] Restrict self-addressed monetary records (awaiting user confirmation)
- [x] Protect avatar deletion and sanitize account/mission errors
- [ ] Resolve SMS recipient finding (awaiting user confirmation of recipient restriction)
- [x] Verify implemented fixes (25 tests; signed-in active/inactive access checks) and update 11 selected statuses; two contextual restrictions await approval

## Driver folders, documents and flights
- [x] Lock new mission/standby registration to the selected driver; exact totals and search
- [x] Driver documents, insurance and advance expiry warnings (in-app bell; configurable lead time)
- [x] Flying personnel panel with outbound/return tickets, private files and mission passenger selection
- [x] Verify saved records, edit/delete, search and expiry rules (19 tests; signed-in flows; mobile/desktop)

## Stage 1 (done)
- [x] Design system, logo, favicon, Persian RTL
- [x] Landing page
- [x] Username login (3 roles), first-admin setup, remember me
- [x] Admin: dashboard, drivers, employees, vehicles, settings (workplace = Golgohar Zamin, Bardsir)
- [x] Driver & employee basic panels, change password

## Stage 2 (done; signed-in pages not yet exercised in a browser)
- [x] Login page: back-to-home button
- [x] Dashboard: monthly salary total hidden until admin reveals it
- [x] Map location picker, smart assignment (چینش) with road routing
- [x] Removed non-working sort buttons on employees page
- [x] Rewards (everyone) and penalties (person + admin)
- [x] Messages to admin; green once read
- [x] Missions + SMS outbox (real sending waits on the user's SMS provider key)
- [x] Driver/employee panels show their published service
- [x] Uploaded ZIP homepage design applied; new login ring, no contact arrow, vivid phone icon; app recolored to its teal theme

## Stage 3
- [ ] Login page: separate admin / driver / employee panels
- [ ] Three sample accounts (one per panel), credentials reported in chat
- [ ] Planning: driver–passenger co-travel restrictions (unlimited)
- [ ] Explain how planning/routing works and how to verify it

## Stage 4 (this request)
- [x] Rebuilt project from uploaded ZIP on the new backend
- [x] New Barsoo logo in header, drawer, footer, login and tab icon
- [x] Hamburger menu on the homepage
- [x] About section moved to the end; year shown as ۱۳۷۲
- [x] Phone, fax, email, postal code and head-office address placed
- [x] Smart assignment saved automatically after it runs
- [x] Separate women's service (auto when many women, toggle for admin)
- [x] Delete on drivers, employees, vehicles and other lists (already present)
- [ ] Put the code on GitHub (user connects GitHub in Project settings → Git)
- [ ] Old accounts and records (needs an export from the old project, or start fresh)

## Waiting on user
- [ ] SMS provider account/key for real sending

## Standby records and history
- [x] Standby-only records (updated: no countdown; admin edit/delete)
- [x] Date-range search and bounded pagination for missions and standby
- [x] Tests and signed-in verification (temporary test admin; submission/cancel/reload, 21-row archive pagination, locked UI, desktop/mobile)

## Later stages
- [ ] Keep service arrangements out of mission history
- [ ] Iranian plate entry/display and prominent assigned-driver stamp
- [ ] Recreate missing drivers from the user's earlier six-name list
- [x] Remove standby tabs and registration from missions; keep only the dedicated standby page
- [x] Fix switch thumb motion for RTL (on moves left)
- [x] Add the 10 supplied engineers and 6 drivers through existing account creation (verified after reload; unknown details left blank, random passwords for admin to reset)
- [x] Light logo-inspired gradient menu and separate close-button space
- [x] Separate standby page in the administrator hamburger menu
- [ ] Hide Lovable badge (publishing setting requires eligible plan/editor permission)
- [ ] Payroll & financial reports (PDF/Excel)
- [ ] Reports & analytics

## Current request
- [x] Dashboard standby shortcut
- [x] Driver folders in mission and standby history with server-side filtering
- [x] Persian calendar for date selection
- [x] Remove standby countdown and allow admin editing/deletion
- [x] Verify signed-in creation, editing, deletion and folder filters
- [ ] Hide Lovable badge (blocked: requires editor role on Pro or higher)

## Approved folder and accounting request
- [ ] Remove the three confirmed incorrect records; separate deleted-driver archive and accurate counts
- [ ] Emergency contact for drivers and person-owned folders in all person-record forms
- [ ] Rename flights and group passenger trips in folders
- [ ] Six-second server-enforced undo for every user-facing deletion
- [ ] Monthly Jalali accounting, per-mission fees, common per-entry standby fee, saved statements, Excel and print
- [ ] Test rules and authenticated flows, check preview and commit
