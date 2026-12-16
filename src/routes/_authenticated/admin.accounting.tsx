import { useMemo, useState, type FormEvent } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { useQuery, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { ArrowRight, Calculator, FileSpreadsheet, Folder, Loader2, Printer, Save, Search, WalletCards } from "lucide-react";
import { toast } from "sonner";
import { PageHeader, StatCard } from "@/components/app/AppShell";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { accountingRateQuery, driverPayrollQuery } from "@/lib/accounting-queries";
import { savePayrollStatement, updateStandbyRate } from "@/lib/accounting.functions";
import { buildPayrollPayload, currentJalaliMonth, jalaliMonthRange, recentJalaliMonths, type PayrollPayload } from "@/lib/accounting";
import { driversQuery, type DriverWithRefs } from "@/lib/queries";
import { formatJalali, formatNumber, formatToman, toEnDigits, toFaDigits } from "@/lib/fa";
import { readError } from "@/lib/errors";

export const Route = createFileRoute("/_authenticated/admin/accounting")({
  head: () => ({
    meta: [
      { title: "حسابداری ماهانه رانندگان | برسو" },
      { name: "description", content: "محاسبه و ذخیره کارکرد ماهانه هر راننده، شامل حقوق ثابت، مأموریت و در اختیاری." },
      { property: "og:title", content: "حسابداری ماهانه رانندگان | برسو" },
      { property: "og:description", content: "صورت‌وضعیت ماهانه اختصاصی هر راننده با خروجی اکسل و چاپ." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  loader: ({ context }) => Promise.all([
    context.queryClient.ensureQueryData(driversQuery),
    context.queryClient.ensureQueryData(accountingRateQuery),
  ]),
  component: AccountingPage,
});

function AccountingPage() {
  const { data: drivers } = useSuspenseQuery(driversQuery);
  const { data: rate } = useSuspenseQuery(accountingRateQuery);
  const queryClient = useQueryClient();
  const updateRate = useServerFn(updateStandbyRate);
  const [selected, setSelected] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [month, setMonth] = useState(currentJalaliMonth);
  const [standbyFee, setStandbyFee] = useState(String(rate?.standby_fee ?? ""));
  const [rateBusy, setRateBusy] = useState(false);
  const months = useMemo(() => recentJalaliMonths(24), []);
  const driver = drivers.find((row) => row.id === selected) ?? null;
  const filtered = drivers.filter((row) => row.profile.full_name.includes(search.trim()) || row.profile.username.includes(search.trim()));

  async function saveRate(event: FormEvent) {
    event.preventDefault();
    const amount = Number(toEnDigits(standbyFee).replace(/[^0-9]/g, ""));
    if (!standbyFee.trim() || !Number.isSafeInteger(amount) || amount < 0) {
      toast.error("مبلغ ثابت در اختیاری را به تومان وارد کنید");
      return;
    }
    setRateBusy(true);
    try {
      await updateRate({ data: { standbyFee: amount } });
      await queryClient.invalidateQueries({ queryKey: ["accounting-rate"] });
      toast.success("مبلغ واحد در اختیاری برای همه رانندگان ذخیره شد");
    } catch (error) {
      toast.error(readError(error));
    } finally {
      setRateBusy(false);
    }
  }

  return (
    <div>
      <PageHeader
        title="حسابداری رانندگان"
        description="کارکرد هر راننده در پایان ماه، داخل پوشهٔ اختصاصی خودش"
        actions={driver ? <Button variant="outline" onClick={() => setSelected(null)}><ArrowRight /> همهٔ پوشه‌ها</Button> : null}
      />

      <form onSubmit={saveRate} className="mb-6 grid gap-3 rounded-2xl border bg-card p-4 shadow-soft sm:grid-cols-[minmax(0,1fr)_auto] sm:items-end">
        <div className="space-y-2">
          <Label htmlFor="standby-rate">مبلغ ثابت هر بار در اختیاری برای همه رانندگان (تومان)</Label>
          <Input id="standby-rate" inputMode="numeric" dir="ltr" value={standbyFee} onChange={(event) => setStandbyFee(event.target.value)} placeholder="مثلاً 500000" />
          <p className="text-xs text-muted-foreground">این مبلغ هنگام ثبت هر در اختیاری در همان سابقه ذخیره می‌شود.</p>
        </div>
        <Button type="submit" variant="soft" disabled={rateBusy}>{rateBusy ? <Loader2 className="animate-spin" /> : <Save />} ذخیره مبلغ</Button>
      </form>

      <div className="mb-5 flex flex-col gap-3 rounded-2xl border bg-card p-4 sm:flex-row sm:items-end">
        <div className="space-y-2 sm:w-56">
          <Label htmlFor="payroll-month">ماه حسابداری</Label>
          <select id="payroll-month" value={month} onChange={(event) => setMonth(event.target.value)} className="h-11 w-full rounded-xl border border-input bg-background px-3 text-sm">
            {months.map((key) => <option key={key} value={key}>{toFaDigits(jalaliMonthRange(key).label)}</option>)}
          </select>
        </div>
        {!driver ? (
          <div className="relative flex-1">
            <Label htmlFor="accounting-search">جست‌وجوی راننده</Label>
            <Search className="absolute bottom-3 right-3 h-4 w-4 text-muted-foreground" />
            <Input id="accounting-search" value={search} onChange={(event) => setSearch(event.target.value)} className="mt-2 pr-10" placeholder="نام یا نام کاربری…" />
          </div>
        ) : null}
      </div>

      {driver ? (
        <DriverPayroll key={`${driver.id}-${month}`} driver={driver} month={month} />
      ) : (
        <section aria-label="پوشه‌های حسابداری رانندگان">
          <div className="mb-3 flex items-center gap-2">
            <WalletCards className="h-5 w-5 text-primary" />
            <h2 className="font-bold">پوشه‌های حسابداری</h2>
          </div>
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {filtered.map((row) => (
              <button key={row.id} type="button" onClick={() => setSelected(row.id)} className="group flex items-center gap-4 rounded-2xl border bg-card p-5 text-right shadow-soft transition hover:-translate-y-0.5 hover:border-primary">
                <span className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-gradient-brand-soft"><Folder className="h-6 w-6 fill-primary/10 text-primary" /></span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-bold">{row.profile.full_name}</span>
                  <span className="mt-1 block text-xs text-muted-foreground">حقوق ثابت: {formatToman(row.monthly_salary)}</span>
                  <span className="mt-2 block text-xs font-bold text-primary">مشاهده کارکرد {toFaDigits(jalaliMonthRange(month).label)}</span>
                </span>
              </button>
            ))}
          </div>
          {!filtered.length ? <p className="rounded-2xl border border-dashed p-10 text-center text-muted-foreground">راننده‌ای پیدا نشد.</p> : null}
        </section>
      )}
    </div>
  );
}

function DriverPayroll({ driver, month }: { driver: DriverWithRefs; month: string }) {
  const queryClient = useQueryClient();
  const records = useQuery(driverPayrollQuery(driver.id, month));
  const saveStatement = useServerFn(savePayrollStatement);
  const [busy, setBusy] = useState<"save" | "excel" | null>(null);
  const payroll = useMemo(() => records.data ? buildPayrollPayload({
    driverId: driver.id,
    driverName: driver.profile.full_name,
    month,
    salary: driver.monthly_salary,
    missions: records.data.missions,
    standby: records.data.standby,
  }) : null, [driver, month, records.data]);

  async function save() {
    setBusy("save");
    try {
      await saveStatement({ data: { driverId: driver.id, month } });
      await queryClient.invalidateQueries({ queryKey: ["driver-payroll", driver.id, month] });
      toast.success("صورت‌وضعیت در پوشهٔ همین راننده ذخیره شد");
    } catch (error) {
      toast.error(readError(error));
    } finally {
      setBusy(null);
    }
  }

  async function excel() {
    if (!payroll) return;
    setBusy("excel");
    try {
      const { default: writeXlsxFile } = await import("write-excel-file/browser");
      await writeXlsxFile(excelRows(payroll)).toFile(`صورت-وضعیت-${driver.profile.username}-${month}.xlsx`);
      toast.success("فایل اکسل صورت‌وضعیت آماده شد");
    } catch (error) {
      toast.error(readError(error));
    } finally {
      setBusy(null);
    }
  }

  if (records.isLoading) return <div className="grid place-items-center rounded-2xl border bg-card py-20"><Loader2 className="animate-spin text-primary" /></div>;
  if (records.error || !payroll || !records.data) return <p role="alert" className="text-destructive">{readError(records.error)}</p>;

  const unpriced = payroll.unpricedMissionCount + payroll.unpricedStandbyCount;
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 print:hidden">
        <div>
          <h2 className="text-lg font-black">پوشهٔ {driver.profile.full_name}</h2>
          <p className="text-sm text-muted-foreground">
            {records.data.statement ? `آخرین ذخیره: ${formatJalali(records.data.statement.created_at, { dateStyle: "medium", timeStyle: "short" })}` : "این ماه هنوز ذخیره نشده است"}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button variant="hero" onClick={() => void save()} disabled={busy !== null}>{busy === "save" ? <Loader2 className="animate-spin" /> : <Save />} ذخیره صورت‌وضعیت</Button>
          <Button variant="outline" onClick={() => void excel()} disabled={busy !== null}>{busy === "excel" ? <Loader2 className="animate-spin" /> : <FileSpreadsheet />} خروجی اکسل</Button>
          <Button variant="outline" onClick={() => window.print()}><Printer /> چاپ</Button>
        </div>
      </div>

      <section id="payroll-print" className="space-y-5 rounded-2xl border bg-card p-5 shadow-soft print:rounded-none print:border-0 print:shadow-none">
        <header className="border-b pb-4">
          <div className="flex items-center gap-2 text-primary print:text-foreground"><Calculator className="h-5 w-5" /><h2 className="text-xl font-black">صورت‌وضعیت کارکرد راننده</h2></div>
          <p className="mt-2 font-bold">{driver.profile.full_name} · {toFaDigits(payroll.monthLabel)}</p>
          <p className="mt-1 text-xs text-muted-foreground">کد پرسنلی: {toFaDigits(driver.profile.personnel_id) || "—"}</p>
        </header>

        <div className="grid grid-cols-2 gap-3 xl:grid-cols-4 print:grid-cols-4">
          <StatCard label="حقوق ثابت ماهانه" value={formatToman(payroll.fixedSalary)} icon={WalletCards} />
          <StatCard label="حق مأموریت‌ها" value={formatToman(payroll.missionTotal)} icon={Calculator} hint={`${toFaDigits(payroll.missionCount)} مأموریت`} />
          <StatCard label="حق در اختیاری‌ها" value={formatToman(payroll.standbyTotal)} icon={Calculator} hint={`${toFaDigits(payroll.standbyCount)} سابقه`} />
          <StatCard label="جمع قابل پرداخت" value={formatToman(payroll.grandTotal)} icon={WalletCards} />
        </div>

        {unpriced ? <p className="rounded-xl bg-warning/10 p-3 text-sm text-warning-foreground print:border">{toFaDigits(unpriced)} سابقه بدون مبلغ است و در جمع محاسبه نشده؛ مبلغ آن‌ها را در سوابق اصلاح کنید.</p> : null}

        <PayrollTable title="جزئیات مأموریت‌ها" empty="در این ماه مأموریتی ثبت نشده است." headers={["تاریخ", "مبدا", "مقصد", "حق مأموریت"]} rows={payroll.missions.map((row) => [formatJalali(`${row.mission_date}T12:00:00Z`), row.origin_label, row.destination_label, formatNumber(row.fee)])} />
        <PayrollTable title="جزئیات در اختیاری‌ها" empty="در این ماه در اختیاری ثبت نشده است." headers={["تاریخ", "توضیحات", "حق در اختیاری"]} rows={payroll.standby.map((row) => [formatJalali(`${row.duty_date}T12:00:00Z`), row.notes || "—", formatNumber(row.fee)])} />

        <footer className="flex flex-wrap items-center justify-between gap-3 border-t pt-4">
          <span className="font-bold">جمع حقوق ثابت + مأموریت‌ها + در اختیاری‌ها</span>
          <strong className="text-lg">{formatToman(payroll.grandTotal)}</strong>
        </footer>
      </section>
    </div>
  );
}

function PayrollTable({ title, headers, rows, empty }: { title: string; headers: string[]; rows: string[][]; empty: string }) {
  return (
    <section>
      <h3 className="mb-2 text-sm font-black">{title}</h3>
      {rows.length ? (
        <div className="overflow-x-auto rounded-xl border print:overflow-visible">
          <table className="w-full min-w-[560px] border-collapse text-right text-xs print:min-w-0">
            <thead className="bg-muted"><tr>{headers.map((header) => <th key={header} className="p-3 font-bold">{header}</th>)}</tr></thead>
            <tbody>{rows.map((row, index) => <tr key={index} className="border-t">{row.map((cell, cellIndex) => <td key={cellIndex} className="p-3">{cell}</td>)}</tr>)}</tbody>
          </table>
        </div>
      ) : <p className="rounded-xl bg-muted p-4 text-sm text-muted-foreground">{empty}</p>}
    </section>
  );
}

type ExcelCell = { value: string | number | null; fontWeight?: "bold" };
function excelRows(payroll: PayrollPayload): ExcelCell[][] {
  const heading = (value: string): ExcelCell => ({ value, fontWeight: "bold" });
  return [
    [heading("صورت‌وضعیت کارکرد راننده")],
    [heading("راننده"), { value: payroll.driverName }, heading("ماه"), { value: payroll.monthLabel }],
    [],
    [heading("حقوق ثابت"), { value: payroll.fixedSalary }],
    [heading("جمع حق مأموریت"), { value: payroll.missionTotal }],
    [heading("جمع حق در اختیاری"), { value: payroll.standbyTotal }],
    [heading("جمع قابل پرداخت"), { value: payroll.grandTotal }],
    [],
    [heading("مأموریت‌ها")],
    [heading("تاریخ"), heading("مبدا"), heading("مقصد"), heading("مبلغ")],
    ...payroll.missions.map((row) => [{ value: row.mission_date }, { value: row.origin_label }, { value: row.destination_label }, { value: row.fee }]),
    [],
    [heading("در اختیاری‌ها")],
    [heading("تاریخ"), heading("توضیحات"), heading("مبلغ")],
    ...payroll.standby.map((row) => [{ value: row.duty_date }, { value: row.notes }, { value: row.fee }]),
  ];
}
