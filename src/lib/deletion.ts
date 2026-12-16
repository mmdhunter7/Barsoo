import type { QueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';

export const UNDO_SECONDS = 6;
export function canUndo(deadline: string, now = Date.now()) { return now < Date.parse(deadline); }
export async function undoDelete(entity: string, id: string, client: QueryClient) {
  const { data, error } = await supabase.rpc('request_record_deletion', { _entity: entity, _id: id });
  if (error) throw new Error(error.message);
  await client.invalidateQueries();
  return data;
}
