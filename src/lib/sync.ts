import { supabase } from './supabase';
import { useStore } from './store';

let syncing = false;
let timer: ReturnType<typeof setTimeout> | null = null;

export function scheduleSync(delay = 1200) {
  if (timer) clearTimeout(timer);
  timer = setTimeout(() => {
    timer = null;
    void syncNow();
  }, delay);
}

/** Push pending local writes, then pull remote state and merge
 *  (per date, last write wins). Safe to call often; no-ops while running. */
export async function syncNow(): Promise<void> {
  if (!supabase || syncing) return;
  syncing = true;
  try {
    const { data } = await supabase.auth.getSession();
    const userId = data.session?.user.id;
    if (!userId) return;

    useStore.getState().setMeta({ syncing: true, lastError: null });
    await pushOutbox(userId);
    await pullRemote(userId);
    useStore.getState().setMeta({ syncing: false, lastSync: Date.now(), lastError: null });
  } catch (e) {
    const message = e instanceof Error ? e.message : String(e);
    useStore.getState().setMeta({ syncing: false, lastError: message });
  } finally {
    syncing = false;
  }
}

async function pushOutbox(userId: string): Promise<void> {
  if (!supabase) return;
  const { outbox, events, weights, phases, completeOps } = useStore.getState();
  const keys = Object.keys(outbox);
  if (!keys.length) return;

  const done: string[] = [];
  for (const k of keys) {
    const op = outbox[k];

    if (op.table === 'events') {
      const rec = events[op.id];
      if (!rec) {
        // Local record is gone (e.g. "Start new phase"): remove the cloud row.
        const { error } = await supabase
          .from('events')
          .delete()
          .eq('user_id', userId)
          .eq('date', op.id);
        if (error) throw new Error(`events delete ${op.id}: ${error.message}`);
        done.push(k);
        continue;
      }
      if (rec.deleted) {
        const { error } = await supabase
          .from('events')
          .delete()
          .eq('user_id', userId)
          .eq('date', op.id);
        if (error) throw new Error(`events delete ${op.id}: ${error.message}`);
      } else {
        const { error } = await supabase.from('events').upsert(
          {
            user_id: userId,
            date: op.id,
            status: rec.status,
            updated_at: new Date(rec.updatedAt).toISOString(),
          },
          { onConflict: 'user_id,date' }
        );
        if (error) throw new Error(`events upsert ${op.id}: ${error.message}`);
      }
    } else if (op.table === 'weights') {
      const rec = weights[op.id];
      if (!rec) {
        // Local record is gone (e.g. "Clear all data"): remove the cloud row.
        const { error } = await supabase
          .from('weights')
          .delete()
          .eq('user_id', userId)
          .eq('date', op.id);
        if (error) throw new Error(`weights delete ${op.id}: ${error.message}`);
        done.push(k);
        continue;
      }
      if (rec.deleted) {
        const { error } = await supabase
          .from('weights')
          .delete()
          .eq('user_id', userId)
          .eq('date', op.id);
        if (error) throw new Error(`weights delete ${op.id}: ${error.message}`);
      } else {
        const { error } = await supabase.from('weights').upsert(
          {
            user_id: userId,
            date: op.id,
            kg: rec.kg,
            updated_at: new Date(rec.updatedAt).toISOString(),
          },
          { onConflict: 'user_id,date' }
        );
        if (error) throw new Error(`weights upsert ${op.id}: ${error.message}`);
      }
    } else {
      // phases — immutable snapshots; no tombstones, deletion = row gone.
      const rec = phases[op.id];
      if (!rec) {
        const { error } = await supabase
          .from('phases')
          .delete()
          .eq('user_id', userId)
          .eq('id', op.id);
        if (error) throw new Error(`phases delete ${op.id}: ${error.message}`);
        done.push(k);
        continue;
      }
      const { error } = await supabase.from('phases').upsert(
        {
          user_id: userId,
          id: rec.id,
          plan_name: rec.planName,
          start_date: rec.startDate,
          end_date: rec.endDate,
          start_weight: rec.startWeight,
          end_weight: rec.endWeight,
          completed: rec.completed,
          completed_on: rec.completedOn,
          done_count: rec.doneCount,
          plan_length: rec.planLength,
          longest_streak: rec.longestStreak,
          updated_at: new Date(rec.updatedAt).toISOString(),
        },
        { onConflict: 'user_id,id' }
      );
      if (error) throw new Error(`phases upsert ${op.id}: ${error.message}`);
    }
    done.push(k);
  }
  completeOps(done);
}

async function pullRemote(userId: string): Promise<void> {
  if (!supabase) return;
  const [ev, wt, ph] = await Promise.all([
    supabase
      .from('events')
      .select('date,status,updated_at')
      .eq('user_id', userId),
    supabase
      .from('weights')
      .select('date,kg,updated_at')
      .eq('user_id', userId),
    supabase
      .from('phases')
      .select('id,plan_name,start_date,end_date,start_weight,end_weight,completed,completed_on,done_count,plan_length,longest_streak,updated_at')
      .eq('user_id', userId),
  ]);
  if (ev.error) throw new Error(`events select: ${ev.error.message}`);
  if (wt.error) throw new Error(`weights select: ${wt.error.message}`);
  // Merge what we got even if the phases table is missing, so workout/weight
  // sync keeps working until the migration is run — then surface the error.
  useStore.getState().applyRemote(ev.data ?? [], wt.data ?? [], ph.data ?? []);
  if (ph.error) throw new Error(`phases select: ${ph.error.message} — run supabase/migrate-phases.sql`);
}

let initialized = false;

/** Wire up automatic sync: on start, on reconnect, on tab focus, and shortly
 *  after any local change lands in the outbox. */
export function initSync() {
  if (initialized) return;
  initialized = true;
  if (!supabase) return;

  if (typeof window !== 'undefined') {
    window.addEventListener('online', () => void syncNow());
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible') void syncNow();
    });
  }

  useStore.subscribe((s, prev) => {
    if (s.outbox !== prev.outbox && Object.keys(s.outbox).length > 0) scheduleSync();
  });

  void syncNow();
}
