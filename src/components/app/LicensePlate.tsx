import { Input } from "@/components/ui/input";
import { toFaDigits } from "@/lib/fa";
import { formatPlate, parsePlate, plateDigits, PLATE_LETTERS, type PlateParts } from "@/lib/plate";
import { cn } from "@/lib/utils";

function PlateBand() {
  return <div className="license-plate-band" aria-hidden="true"><span className="license-plate-flag"><i /><i /><i /></span><span>ج.ا.<br />ایران</span></div>;
}

export function LicensePlate({ value, className }: { value: string; className?: string }) {
  const parts = parsePlate(value);
  if (!parts || !parts.first || !parts.serial || !parts.region) return <span className={cn("inline-block rounded-md border px-3 py-2 text-sm font-bold", className)}>{toFaDigits(value) || "—"}</span>;
  return <div className={cn("license-plate", className)} dir="ltr" role="img" aria-label={`پلاک ${toFaDigits(value)}`}>
    <PlateBand /><span className="license-plate-number">{toFaDigits(parts.first)}</span><span className="license-plate-letter">{parts.letter}</span><span className="license-plate-number">{toFaDigits(parts.serial)}</span><div className="license-plate-region"><span>ایران</span><b>{toFaDigits(parts.region)}</b></div>
  </div>;
}

export function LicensePlateInput({ value, onChange }: { value: string; onChange: (value: string) => void }) {
  const parts = parsePlate(value) ?? { first: "", letter: "ب", serial: "", region: "" };
  const change = (key: keyof PlateParts, next: string) => onChange(formatPlate({ ...parts, [key]: next }));
  return <div className="space-y-2">
    {value && !parsePlate(value) ? <p className="text-xs text-muted-foreground">پلاک فعلی: {toFaDigits(value)}</p> : null}
    <div className="license-plate license-plate-edit" dir="ltr">
      <PlateBand />
      <Input aria-label="دو رقم اول پلاک" className="license-plate-field" inputMode="numeric" value={toFaDigits(parts.first)} placeholder="••" maxLength={2} pattern="[0-9۰-۹٠-٩]{2}" required onChange={(e) => change("first", plateDigits(e.target.value, 2))} />
      <select aria-label="حرف پلاک" value={parts.letter} onChange={(e) => change("letter", e.target.value)} className="license-plate-select">{PLATE_LETTERS.map((letter) => <option key={letter} value={letter}>{letter}</option>)}</select>
      <Input aria-label="سه رقم پلاک" className="license-plate-field" inputMode="numeric" value={toFaDigits(parts.serial)} placeholder="•••" maxLength={3} pattern="[0-9۰-۹٠-٩]{3}" required onChange={(e) => change("serial", plateDigits(e.target.value, 3))} />
      <div className="license-plate-region"><span>ایران</span><Input aria-label="کد ایران پلاک" className="license-plate-field" inputMode="numeric" value={toFaDigits(parts.region)} placeholder="••" maxLength={2} pattern="[0-9۰-۹٠-٩]{2}" required onChange={(e) => change("region", plateDigits(e.target.value, 2))} /></div>
    </div>
  </div>;
}