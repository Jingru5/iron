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
  useStore.getState().setMeta({ syncing: true, lastError: null });
  try {
    await pushOutbox();
    await pullRemote();
    useStore.getState().setMeta({ syncing: false, lastSync: Date.now(), lastError: null });
  } catch (e) {
    const message = e instanceof Error ? e.message : String(e);
    useStore.getState().setMeta({ syncing: false, lastError: message });
  } finally {
    syncing = false;
  }
}

async function pushOutbox(): Promise<void> {
  if (!supabase) return;
  const { outbox, events, weights, completeOps } = useStore.getState();
  const keys = Object.keys(outbox);
  if (!keys.length) return;

  const done: string[] = [];
  for (const k of keys) {
    const op = outbox[k];

    if (op.table === 'events') {
      const rec = events[op.id];
      if (!rec) {
        done.push(k);
        continue;
      }
      if (rec.deleted) {
        const { error } = await supabase.from('events').delete().eq('date', op.id);
        if (error) throw new Error(`events delete ${op.id}: ${error.message}`);
      } else {
        const { error } = await supabase.from('events').upsert({
          date: op.id,
          status: rec.status,
          updated_at: new Date(rec.updatedAt).toISOString(),
        });
        if (error) throw new Error(`events upsert ${op.id}: ${error.message}`);
      }
    } else {
      const rec = weights[op.id];
      if (!rec) {
        done.push(k);
        continue;
      }
      if (rec.deleted) {
        const { error } = await supabase.from('weights').delete().eq('date', op.id);
        if (error) throw new Error(`weights delete ${op.id}: ${error.message}`);
      } else {
        const { error } = await supabase.from('weights').upsert({
          date: op.id,
          kg: rec.kg,
          updated_at: new Date(rec.updatedAt).toISOString(),
        });
        if (error) throw new Error(`weights upsert ${op.id}: ${error.message}`);
      }
    }
    done.push(k);
  }
  completeOps(done);
}

async function pullRemote(): Promise<void> {
  if (!supabase) return;
  const [ev, wt] = await Promise.all([
    supabase.from('events').select('date,status,updated_at'),
    supabase.from('weights').select('date,kg,updated_at'),
  ]);
  if (ev.error) throw new Error(`events select: ${ev.error.message}`);
  if (wt.error) throw new Error(`weights select: ${wt.error.message}`);
  useStore.getState().applyRemote(ev.data ?? [], wt.data ?? []);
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
