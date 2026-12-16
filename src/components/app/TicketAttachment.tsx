import { Download, Paperclip, X } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { readError } from "@/lib/errors";
export async function removeTicketFiles(paths: (string | null | undefined)[]) {
  const files = paths.filter((p): p is string => Boolean(p));
  if (!files.length) return;
  const { error } = await supabase.storage.from("travel-tickets").remove(files);
  if (error) throw error;
}
export async function uploadTicket(file: File) {
  if (!["application/pdf", "image/jpeg", "image/png", "image/webp"].includes(file.type) || file.size > 10 * 1024 * 1024) throw new Error("فایل بلیط باید PDF یا تصویر و حداکثر ۱۰ مگابایت باشد");
  const path = `${crypto.randomUUID()}/${file.name.replace(/[^\w.\-]/g, "_")}`;
  const { error } = await supabase.storage.from("travel-tickets").upload(path, file);
  if (error) throw error;
  return path;
}
export function TicketDownload({ path }: { path: string }) {
  async function download() {
    try { const { data, error } = await supabase.storage.from("travel-tickets").createSignedUrl(path, 60); if (error) throw error; if (!data?.signedUrl) return; const a = document.createElement("a"); a.href = data.signedUrl; a.target = "_blank"; a.rel = "noopener noreferrer"; a.click(); } catch (error) { toast.error(readError(error)); }
  }
  return <Button type="button" variant="outline" size="sm" className="mt-2" onClick={() => void download()}><Download className="h-3 w-3" /> فایل بلیط</Button>;
}
export function TicketAttachment({ id, path, file, onFile, onRemove }: { id: string; path: string | null; file: File | null; onFile: (f: File | null) => void; onRemove: () => void }) {
  return <div className="space-y-2 sm:col-span-2"><Label htmlFor={id} className="flex items-center gap-2"><Paperclip className="h-4 w-4" /> فایل بلیط (PDF یا تصویر)</Label><Input id={id} type="file" accept="application/pdf,image/jpeg,image/png,image/webp" onChange={(e) => onFile(e.target.files?.[0] ?? null)} />{file ? <span className="block break-words text-xs">{file.name}</span> : path ? <div className="flex items-center gap-2"><TicketDownload path={path} /><Button type="button" variant="ghost" size="icon" aria-label="حذف فایل بلیط" onClick={onRemove}><X className="h-4 w-4" /></Button></div> : null}</div>;
}
