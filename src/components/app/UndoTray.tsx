import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { Undo2 } from 'lucide-react';
import { toast } from 'sonner';
import { supabase } from '@/integrations/supabase/client';
import { Button } from '@/components/ui/button';
import { toFaDigits } from '@/lib/fa';
import { readError } from '@/lib/errors';
import { canUndo } from '@/lib/deletion';

export function UndoTray() {
  const client = useQueryClient();
  const [now, setNow] = useState(Date.now());
  const [busy, setBusy] = useState<string | null>(null);
  const rows = useQuery({ queryKey: ['pending-deletions'], queryFn: async () => {
    const { data, error } = await supabase.from('deletion_requests').select('id,deadline,entity,record_id').is('restored_at', null).gt('deadline', new Date().toISOString()).order('deadline').limit(30);
    if (error) throw error;
    return data ?? [];
  }, refetchInterval: (q) => q.state.data?.length ? 500 : false, staleTime: 0 });
  useEffect(() => { if (!rows.data?.length) return; const t = setInterval(() => setNow(Date.now()), 100); return () => clearInterval(t); }, [rows.data]);
  const pending = rows.data?.filter(r => canUndo(r.deadline, now)) ?? [];
  if (!pending.length) return null;
  return <aside aria-label="بازگردانی حذف" className="fixed bottom-4 left-4 right-4 z-50 mx-auto flex max-w-md flex-col gap-2">{pending.map(r => <div key={r.id} role="status" className="flex items-center justify-between gap-3 rounded-lg border bg-card p-3 shadow-soft"><span className="text-sm">حذف شد · {toFaDigits(Math.max(0, Math.ceil((Date.parse(r.deadline)-now)/1000)))} ثانیه</span><Button variant="outline" size="sm" disabled={busy===r.id} onClick={async () => {setBusy(r.id); try {const {error}=await supabase.rpc('restore_record_deletion',{_request:r.id});if(error)throw error;await client.invalidateQueries();toast.success('بازگردانده شد');}catch(e){toast.error(readError(e));}finally{setBusy(null);}}}><Undo2 className="h-4 w-4"/>بازگردانی</Button></div>)}</aside>;
}
