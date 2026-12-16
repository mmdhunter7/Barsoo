import { useState } from "react";
import { CalendarDays } from "lucide-react";
import { Calendar } from "@/components/ui/calendar";
import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { formatJalali } from "@/lib/fa";

export function JalaliDatePicker({ id, value, onChange, required = false }: { id: string; value: string; onChange: (value: string) => void; required?: boolean }) {
  const [open, setOpen] = useState(false);
  const selected = value ? new Date(`${value}T12:00:00`) : undefined;
  return <Popover open={open} onOpenChange={setOpen}>
    <PopoverTrigger asChild><Button id={id} type="button" variant="outline" aria-required={required} className="h-11 w-full justify-between font-normal"><span>{selected ? formatJalali(selected) : "انتخاب تاریخ"}</span><CalendarDays className="h-4 w-4 text-primary" /></Button></PopoverTrigger>
    <PopoverContent align="start" className="z-[60] w-auto bg-popover p-0" dir="rtl">
      <Calendar persian mode="single" dir="rtl" numerals="arabext" {...(selected ? { selected, defaultMonth: selected } : {})} captionLayout="dropdown" startMonth={new Date(1950, 0)} endMonth={new Date(2100, 11)} formatters={{ formatMonthDropdown: (date) => formatJalali(date, { month: "long" }) }} onSelect={(date) => {
        if (!date) return;
        onChange(`${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`);
        setOpen(false);
      }} />
    </PopoverContent>
  </Popover>;
}