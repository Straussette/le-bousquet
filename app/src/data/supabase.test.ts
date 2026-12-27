import type { SupabaseClient } from '@supabase/supabase-js';
import { expect, it } from 'vitest';
import { SupabaseStore } from './supabase';

/** A table answering like the API: never more than 1000 rows at once. */
function table(rows: unknown[]) {
  const answer = (from: number, to: number) => Promise.resolve({ data: rows.slice(from, Math.min(to + 1, from + 1000)), error: null });
  const q = {
    select: () => q,
    order: () => q,
    range: answer,
    then: (...done: Parameters<ReturnType<typeof answer>['then']>) => answer(0, Infinity).then(...done),
  };
  return q;
}

it('reads every known path, beyond the 1000 rows of one answer', async () => {
  const rows = Array.from({ length: 1332 }, (_, i) => ({ line: [[i, 0], [i, 1]] }));
  const db = { from: (name: string) => table(name === 'hike_paths' ? rows : []) } as unknown as SupabaseClient;
  expect((await new SupabaseStore(db).hikes()).paths).toHaveLength(1332);
});
