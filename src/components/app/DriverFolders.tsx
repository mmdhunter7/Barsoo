import { Folder, FolderOpen, ArrowRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { historyFoldersQuery, type DriverWithRefs } from "@/lib/queries";
import { useQuery } from "@tanstack/react-query";
import { toFaDigits } from "@/lib/fa";
import { useState } from "react";
import { Input } from "@/components/ui/input";

export function DriverFolders({ drivers, selected, onSelect, kind }: { drivers: DriverWithRefs[]; selected: string | null; onSelect: (id: string | null) => void; kind: "mission" | "standby" }) {
  const [search, setSearch] = useState("");
  const counts = useQuery(historyFoldersQuery(kind));
  const folders = drivers.map((d) => ({ id: d.id, name: d.profile.full_name, archived: false, total: counts.data?.find((r) => r.driver_id === d.id)?.total ?? 0 }));
  for (const r of counts.data ?? []) if (r.driver_id && !folders.some((d) => d.id === r.driver_id)) folders.push({ id: r.driver_id, name: r.driver_name || "راننده بایگانی‌شده", archived: true, total: r.total ?? 0 });
  const [archive, setArchive] = useState(false);
  const driver = folders.find((d) => d.id === selected);
  if (selected) return <div className="mb-5 flex flex-wrap items-center gap-3 border-b pb-4"><Button variant="outline" size="sm" onClick={() => onSelect(null)}><ArrowRight className="h-4 w-4" /> همهٔ پوشه‌ها</Button><FolderOpen className="h-5 w-5 text-primary" /><h2 className="font-bold">{driver?.name ?? "سوابق راننده"}</h2></div>;
  const filtered = folders.filter((d) => d.archived === archive && d.name.includes(search.trim()));
  return <><div className="mb-4 flex gap-2"><Button variant={archive ? "outline" : "default"} onClick={() => setArchive(false)}>رانندگان</Button><Button variant={archive ? "default" : "outline"} onClick={() => setArchive(true)}>بایگانی رانندگان حذف‌شده</Button></div><Input aria-label="جستجوی پوشه راننده" placeholder="جستجوی نام راننده…" value={search} onChange={(e) => setSearch(e.target.value)} className="mb-4 max-w-sm" /><div className="mb-6 grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-4">{filtered.map((d) => <Button key={d.id} variant="outline" className="h-auto min-h-20 justify-start gap-3 whitespace-normal rounded-lg p-4 text-right" onClick={() => onSelect(d.id)}><Folder className="h-6 w-6 shrink-0 fill-primary/10 text-primary" /><span className="min-w-0 break-words">{d.name}<span className="mt-1 block text-xs font-normal text-muted-foreground">{counts.isLoading ? "…" : toFaDigits(d.total)} سابقه{d.archived ? " · بایگانی" : ""}</span></span></Button>)}</div>{counts.error ? <p role="alert" className="text-destructive">شمارش پوشه‌ها انجام نشد.</p> : null}{!filtered.length ? <p className="text-muted-foreground">راننده‌ای پیدا نشد.</p> : null}</>;
}