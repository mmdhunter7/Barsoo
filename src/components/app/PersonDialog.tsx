import { useEffect, useRef, useState, type FormEvent, type ReactNode } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Camera, Loader2, Save } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { UserAvatar } from "@/components/app/UserAvatar";
import { LicensePlate } from "@/components/app/LicensePlate";
import { LocationPicker } from "@/components/map/LocationPicker";
import { useQuery } from "@tanstack/react-query";
import { settingsQuery } from "@/lib/queries";
import { uploadAvatar } from "@/hooks/use-avatar-url";
import { createPerson, updatePerson } from "@/lib/users.functions";
import { GENDER_LABEL, TRANSPORT_PREF_LABEL, toEnDigits } from "@/lib/fa";
import { readError } from "@/lib/errors";
import type { DriverWithRefs, EmployeeWithRefs, Vehicle } from "@/lib/queries";

type Role = "driver" | "employee";

type FormState = {
  fullName: string;
  username: string;
  password: string;
  personnelId: string;
  phone: string;
  avatarUrl: string | null;
  vehicleId: string;
  monthlySalary: string;
  emergencyPhone: string;
  startAddress: string;
  startLat: string;
  startLng: string;
  department: string;
  homeAddress: string;
  homeLat: string;
  homeLng: string;
  transportPreference: "both" | "morning" | "afternoon" | "none";
  gender: "male" | "female" | "";
};

const EMPTY: FormState = {
  fullName: "",
  username: "",
  password: "",
  personnelId: "",
  phone: "",
  avatarUrl: null,
  vehicleId: "none",
  monthlySalary: "",
  emergencyPhone: "",
  startAddress: "",
  startLat: "",
  startLng: "",
  department: "",
  homeAddress: "",
  homeLat: "",
  homeLng: "",
  transportPreference: "both",
  gender: "",
};

function numOrNull(v: string): number | null {
  const t = toEnDigits(v).trim();
  if (!t) return null;
  const n = Number(t);
  return Number.isFinite(n) ? n : null;
}

function point(lat: string, lng: string): { lat: number; lng: number } | null {
  const a = numOrNull(lat);
  const b = numOrNull(lng);
  return a == null || b == null ? null : { lat: a, lng: b };
}

function fromDriver(d: DriverWithRefs): FormState {
  return {
    ...EMPTY,
    fullName: d.profile.full_name,
    username: d.profile.username,
    personnelId: d.profile.personnel_id ?? "",
    phone: d.profile.phone ?? "",
    avatarUrl: d.profile.avatar_url,
    vehicleId: d.vehicle_id ?? "none",
    monthlySalary: String(d.monthly_salary ?? ""),
    emergencyPhone: d.emergency_phone ?? "",
    startAddress: d.start_address ?? "",
    startLat: d.start_lat?.toString() ?? "",
    startLng: d.start_lng?.toString() ?? "",
  };
}

function fromEmployee(e: EmployeeWithRefs): FormState {
  return {
    ...EMPTY,
    fullName: e.profile.full_name,
    username: e.profile.username,
    personnelId: e.profile.personnel_id ?? "",
    phone: e.profile.phone ?? "",
    avatarUrl: e.profile.avatar_url,
    department: e.department ?? "",
    homeAddress: e.home_address ?? "",
    homeLat: e.home_lat?.toString() ?? "",
    homeLng: e.home_lng?.toString() ?? "",
    transportPreference: (e.transport_preference as FormState["transportPreference"]) ?? "both",
    gender: e.gender === "male" || e.gender === "female" ? e.gender : "",
  };
}

export function PersonDialog(props: {
  role: Role;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  driver?: DriverWithRefs | null;
  employee?: EmployeeWithRefs | null;
  vehicles?: Vehicle[];
  takenVehicleIds?: Set<string>;
}) {
  const { role, open, onOpenChange, driver, employee, vehicles = [], takenVehicleIds } = props;
  const editingId = role === "driver" ? driver?.id : employee?.id;
  const [form, setForm] = useState<FormState>(EMPTY);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const queryClient = useQueryClient();
  const create = useServerFn(createPerson);
  const { data: settings } = useQuery(settingsQuery);
  const center = { lat: settings?.workplace_lat ?? 29.9275, lng: settings?.workplace_lng ?? 56.5722 };
  const update = useServerFn(updatePerson);

  useEffect(() => {
    if (!open) return;
    if (role === "driver" && driver) setForm(fromDriver(driver));
    else if (role === "employee" && employee) setForm(fromEmployee(employee));
    else setForm(EMPTY);
  }, [open, role, driver, employee]);

  const set = <K extends keyof FormState>(k: K, v: FormState[K]) => setForm((f) => ({ ...f, [k]: v }));

  async function onPhoto(file: File | undefined) {
    if (!file) return;
    setUploading(true);
    try {
      set("avatarUrl", await uploadAvatar(file, "people"));
    } catch (err) {
      toast.error(readError(err));
    } finally {
      setUploading(false);
    }
  }

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    if (!editingId && form.password.length < 6) return void toast.error("رمز عبور حداقل ۶ کاراکتر باشد");
    if (role === "employee" && !form.gender) return void toast.error("مشخص کنید همکار آقا است یا خانم");
    setSaving(true);
    const base = {
      fullName: form.fullName,
      username: form.username,
      personnelId: toEnDigits(form.personnelId) || null,
      phone: toEnDigits(form.phone) || null,
      avatarUrl: form.avatarUrl,
    };
    const driverData = {
      vehicleId: form.vehicleId === "none" ? null : form.vehicleId,
      emergencyPhone: toEnDigits(form.emergencyPhone),
      monthlySalary: Math.round(numOrNull(form.monthlySalary) ?? 0),
      startAddress: form.startAddress || null,
      startLat: numOrNull(form.startLat),
      startLng: numOrNull(form.startLng),
    };
    const employeeData = {
      department: form.department || null,
      homeAddress: form.homeAddress || null,
      homeLat: numOrNull(form.homeLat),
      homeLng: numOrNull(form.homeLng),
      transportPreference: form.transportPreference,
      gender: form.gender || null,
    };
    try {
      if (editingId) {
        if (role === "driver") await update({ data: { role, id: editingId, password: form.password, ...base, driver: driverData } });
        else await update({ data: { role, id: editingId, password: form.password, ...base, employee: employeeData } });
      } else if (role === "driver") {
        await create({ data: { role, password: form.password, ...base, driver: driverData } });
      } else {
        await create({ data: { role, password: form.password, ...base, employee: employeeData } });
      }
      await queryClient.invalidateQueries({ queryKey: [role === "driver" ? "drivers" : "employees"] });
      toast.success(editingId ? "اطلاعات به‌روز شد" : role === "driver" ? "راننده جدید ثبت شد" : "کارمند جدید ثبت شد");
      onOpenChange(false);
    } catch (err) {
      toast.error(readError(err));
    } finally {
      setSaving(false);
    }
  }

  const title = `${editingId ? "ویرایش" : "افزودن"} ${role === "driver" ? "راننده" : "کارمند"}`;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent dir="rtl" className="max-h-[92vh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader className="text-right sm:text-right">
          <DialogTitle className="text-xl">{title}</DialogTitle>
          <DialogDescription>نام کاربری و رمز عبور را به خود فرد اعلام کنید؛ با آن وارد سامانه می‌شود.</DialogDescription>
        </DialogHeader>
        <form onSubmit={onSubmit} className="space-y-6">
          <div className="flex items-center gap-4">
            <UserAvatar path={form.avatarUrl} name={form.fullName || "؟"} className="h-16 w-16" />
            <Button type="button" variant="outline" onClick={() => fileRef.current?.click()} disabled={uploading}>
              {uploading ? <Loader2 className="animate-spin" /> : <Camera />} {form.avatarUrl ? "تغییر تصویر" : "بارگذاری تصویر"}
            </Button>
            <input ref={fileRef} type="file" accept="image/*" className="hidden" onChange={(e) => onPhoto(e.target.files?.[0])} />
          </div>

          <Group title="اطلاعات حساب">
            <F label="نام و نام خانوادگی *"><Input value={form.fullName} onChange={(e) => set("fullName", e.target.value)} required /></F>
            <F label="کد پرسنلی"><Input value={form.personnelId} onChange={(e) => set("personnelId", e.target.value)} /></F>
            <F label="نام کاربری (لاتین) *"><Input dir="ltr" className="text-left" value={form.username} onChange={(e) => set("username", e.target.value)} required /></F>
            <F label={editingId ? "رمز عبور جدید (خالی = بدون تغییر)" : "رمز عبور *"}><Input dir="ltr" className="text-left" type="text" value={form.password} onChange={(e) => set("password", e.target.value)} autoComplete="new-password" /></F>
            <F label="شماره تماس"><Input dir="ltr" className="text-left" value={form.phone} onChange={(e) => set("phone", e.target.value)} placeholder="09xxxxxxxxx" /></F>
          </Group>

          {role === "driver" ? (
            <Group title="اطلاعات رانندگی و مالی">
              <F label="خودروی تخصیص‌یافته">
                <Select value={form.vehicleId} onValueChange={(v) => set("vehicleId", v)}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent dir="rtl">
                    <SelectItem value="none">بدون خودرو</SelectItem>
                    {vehicles.map((v) => (
                      <SelectItem key={v.id} value={v.id} disabled={Boolean(takenVehicleIds?.has(v.id) && v.id !== driver?.vehicle_id)}>
                        {v.model} — {v.plate_number} ({v.capacity} نفر)
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                {vehicles.find((v) => v.id === form.vehicleId) ? <LicensePlate value={vehicles.find((v) => v.id === form.vehicleId)?.plate_number ?? ""} /> : null}
              </F>
              <F label="شماره تماس ضروری (فرد نزدیک) *"><Input dir="ltr" aria-label="شماره تماس ضروری" required={!editingId} value={form.emergencyPhone} onChange={(e) => set("emergencyPhone", e.target.value)} /></F>
              <F label="حقوق ثابت ماهانه (تومان)"><Input dir="ltr" className="text-left" inputMode="numeric" value={form.monthlySalary} onChange={(e) => set("monthlySalary", e.target.value)} /></F>
              <F label="محل شروع حرکت" wide><Textarea rows={2} value={form.startAddress} onChange={(e) => set("startAddress", e.target.value)} /></F>
              <F label="محل دقیق شروع حرکت (منزل راننده) روی نقشه" wide>
                <LocationPicker
                  value={point(form.startLat, form.startLng)}
                  onChange={(p) => setForm((f) => ({ ...f, startLat: p.lat.toFixed(6), startLng: p.lng.toFixed(6) }))}
                  fallbackCenter={center}
                />
              </F>
            </Group>
          ) : (
            <Group title="محل سکونت و سرویس">
              <F label="جنسیت *" wide>
                <div className="grid grid-cols-2 gap-2">
                  {(["male", "female"] as const).map((g) => (
                    <button key={g} type="button" aria-pressed={form.gender === g} onClick={() => set("gender", g)} className={`rounded-xl border px-3 py-2 text-sm font-bold transition ${form.gender === g ? "border-primary bg-accent text-accent-foreground" : "text-muted-foreground hover:bg-muted"}`}>
                      {GENDER_LABEL[g]}
                    </button>
                  ))}
                </div>
              </F>
              <F label="واحد / بخش"><Input value={form.department} onChange={(e) => set("department", e.target.value)} /></F>
              <F label="نوع سرویس">
                <Select value={form.transportPreference} onValueChange={(v) => set("transportPreference", v as FormState["transportPreference"])}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent dir="rtl">
                    {Object.entries(TRANSPORT_PREF_LABEL).map(([k, l]) => <SelectItem key={k} value={k}>{l}</SelectItem>)}
                  </SelectContent>
                </Select>
              </F>
              <F label="نشانی منزل" wide><Textarea rows={2} value={form.homeAddress} onChange={(e) => set("homeAddress", e.target.value)} /></F>
              <F label="محل دقیق منزل روی نقشه" wide>
                <LocationPicker
                  value={point(form.homeLat, form.homeLng)}
                  onChange={(p) => setForm((f) => ({ ...f, homeLat: p.lat.toFixed(6), homeLng: p.lng.toFixed(6) }))}
                  fallbackCenter={center}
                />
              </F>
            </Group>
          )}

          <div className="flex justify-end gap-2">
            <Button type="button" variant="ghost" onClick={() => onOpenChange(false)}>انصراف</Button>
            <Button type="submit" variant="hero" size="lg" disabled={saving || uploading}>
              {saving ? <Loader2 className="animate-spin" /> : <Save />} ذخیره
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function Group({ title, children }: { title: string; children: ReactNode }) {
  return (
    <fieldset className="rounded-2xl border p-4">
      <legend className="px-2 text-sm font-bold text-primary">{title}</legend>
      <div className="grid gap-4 sm:grid-cols-2">{children}</div>
    </fieldset>
  );
}

function F({ label, children, wide }: { label: string; children: ReactNode; wide?: boolean }) {
  return (
    <div className={`space-y-2 ${wide ? "sm:col-span-2" : ""}`}>
      <Label>{label}</Label>
      {children}
    </div>
  );
}
