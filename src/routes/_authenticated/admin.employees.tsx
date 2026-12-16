import { createFileRoute } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { useState } from "react";
import { MapPin, MapPinOff, Pencil, Plus, Search, UsersRound } from "lucide-react";
import { EmptyState, PageHeader } from "@/components/app/AppShell";
import { PersonDialog } from "@/components/app/PersonDialog";
import { UserAvatar } from "@/components/app/UserAvatar";
import { ActiveToggle, StatusBadge } from "@/components/app/ActiveToggle";
import { DeletePersonButton } from "@/components/app/ConfirmDelete";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { employeesQuery, type EmployeeWithRefs } from "@/lib/queries";
import { TRANSPORT_PREF_LABEL, genderLabel, toFaDigits } from "@/lib/fa";

export const Route = createFileRoute("/_authenticated/admin/employees")({
  head: () => ({ meta: [{ title: "مدیریت کارکنان · مدیر | برسو" }, { name: "description", content: "مدیریت کارکنان · مدیر در سامانهٔ حمل‌ونقل کارکنان مهندسی برسو." }, { property: "og:title", content: "مدیریت کارکنان · مدیر | برسو" }, { property: "og:description", content: "مدیریت کارکنان · مدیر در سامانهٔ حمل‌ونقل کارکنان مهندسی برسو." }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" }] }),
  loader: ({ context }) => context.queryClient.ensureQueryData(employeesQuery),
  component: EmployeesPage,
});


function EmployeesPage() {
  const { data: employees } = useSuspenseQuery(employeesQuery);
  const [q, setQ] = useState("");
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<EmployeeWithRefs | null>(null);

  const rows = employees
    .filter((e) => {
      const s = q.trim();
      if (!s) return true;
      return [e.profile.full_name, e.profile.username, e.profile.personnel_id, e.department, e.home_address].some((x) => x?.includes(s));
    })
    .sort((a, b) => a.profile.full_name.localeCompare(b.profile.full_name, "fa"));

  return (
    <div>
      <PageHeader
        title="مدیریت کارکنان"
        description={`${toFaDigits(employees.length)} کارمند ثبت‌شده · ${toFaDigits(employees.filter((e) => e.gender === "female").length)} خانم · ${toFaDigits(employees.filter((e) => e.gender === "male").length)} آقا`}
        actions={<Button variant="hero" onClick={() => { setEditing(null); setOpen(true); }}><Plus /> افزودن کارمند</Button>}
      />
      {employees.length === 0 ? (
        <EmptyState icon={UsersRound} title="هنوز کارمندی ثبت نشده" text="کارکنان را با نشانی و مختصات منزل ثبت کنید تا در برنامه سرویس قرار بگیرند." action={<Button variant="hero" onClick={() => setOpen(true)}><Plus /> افزودن کارمند</Button>} />
      ) : (
        <div className="rounded-2xl border bg-card shadow-soft">
          <div className="flex flex-col gap-3 border-b p-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="relative w-full max-w-sm">
              <Search className="absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="جستجو با نام، واحد، نشانی…" className="h-9 rounded-xl pr-10" />
            </div>
          </div>
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="text-right">کارمند</TableHead>
                  <TableHead className="text-right">جنسیت</TableHead>
                  <TableHead className="text-right">کد پرسنلی</TableHead>
                  <TableHead className="text-right">واحد</TableHead>
                  <TableHead className="text-right">نوع سرویس</TableHead>
                  <TableHead className="text-right">موقعیت منزل</TableHead>
                  <TableHead className="text-right">وضعیت</TableHead>
                  <TableHead />
                </TableRow>
              </TableHeader>
              <TableBody>
                {rows.map((e) => (
                  <TableRow key={e.id}>
                    <TableCell>
                      <div className="flex items-center gap-3">
                        <UserAvatar path={e.profile.avatar_url} name={e.profile.full_name} className="h-8 w-8" />
                        <div className="min-w-0">
                          <div className="whitespace-nowrap font-bold">{e.profile.full_name}</div>
                          <div className="text-xs text-muted-foreground">{toFaDigits(e.profile.phone) || "—"}</div>
                        </div>
                      </div>
                    </TableCell>
                    <TableCell>{e.gender ? genderLabel(e.gender) : <span className="text-warning-foreground">نامشخص</span>}</TableCell>
                    <TableCell>{toFaDigits(e.profile.personnel_id) || "—"}</TableCell>
                    <TableCell>{e.department || "—"}</TableCell>
                    <TableCell>{TRANSPORT_PREF_LABEL[e.transport_preference]}</TableCell>
                    <TableCell>
                      {e.home_lat != null && e.home_lng != null ? (
                        <span className="inline-flex items-center gap-1 text-success"><MapPin className="h-4 w-4" /> ثبت شده</span>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-warning-foreground"><MapPinOff className="h-4 w-4" /> بدون مختصات</span>
                      )}
                    </TableCell>
                    <TableCell>
                      <div className="flex items-center gap-3">
                        <ActiveToggle id={e.id} active={e.profile.is_active} queryKey="employees" />
                        <StatusBadge active={e.profile.is_active} />
                      </div>
                    </TableCell>
                    <TableCell>
                      <div className="flex items-center justify-end gap-1">
                        <Button size="sm" variant="soft" onClick={() => { setEditing(e); setOpen(true); }}><Pencil /> ویرایش</Button>
                        <DeletePersonButton id={e.id} name={e.profile.full_name} kind="employee" />
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        </div>
      )}
      <PersonDialog role="employee" open={open} onOpenChange={setOpen} employee={editing} />
    </div>
  );
}
