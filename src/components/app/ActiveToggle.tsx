import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { Switch } from "@/components/ui/switch";
import { setPersonActive } from "@/lib/users.functions";
import { readError } from "@/lib/errors";

export function ActiveToggle({ id, active, queryKey }: { id: string; active: boolean; queryKey: string }) {
  const [busy, setBusy] = useState(false);
  const queryClient = useQueryClient();
  const run = useServerFn(setPersonActive);
  return (
    <Switch
      checked={active}
      disabled={busy}
      dir="ltr"
      aria-label={active ? "غیرفعال کردن" : "فعال کردن"}
      onCheckedChange={async (v) => {
        setBusy(true);
        try {
          await run({ data: { id, active: v } });
          await queryClient.invalidateQueries({ queryKey: [queryKey] });
          toast.success(v ? "حساب فعال شد" : "حساب غیرفعال شد");
        } catch (err) {
          toast.error(readError(err));
        } finally {
          setBusy(false);
        }
      }}
    />
  );
}

export function StatusBadge({ active }: { active: boolean }) {
  return (
    <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-bold ${active ? "bg-success/15 text-success" : "bg-muted text-muted-foreground"}`}>
      <span className={`h-1.5 w-1.5 rounded-full ${active ? "bg-success" : "bg-muted-foreground"}`} />
      {active ? "فعال" : "غیرفعال"}
    </span>
  );
}
