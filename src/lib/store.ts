import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import { computePhaseStats, newPhaseId } from './phase';
import type {
  DayEvent,
  EventStatus,
  OutboxOp,
  PhaseRecord,
  RemoteEventRow,
  RemotePhaseRow,
  RemoteWeightRow,
  SyncMeta,
  WeightRecord,
} from './types';

// localStorage on web; in-memory fallback elsewhere (native / SSR).
const fallback = new Map<string, string>();
const storage = {
  getItem: (name: string) => {
    try {
      if (typeof window !== 'undefined' && window.localStorage) return window.localStorage.getItem(name);
    } catch {}
    return fallback.get(name) ?? null;
  },
  setItem: (name: string, value: string) => {
    try {
      if (typeof window !== 'undefined' && window.localStorage) {
        window.localStorage.setItem(name, value);
        return;
      }
    } catch {}
    fallback.set(name, value);
  },
  removeItem: (name: string) => {
    try {
      if (typeof window !== 'undefined' && window.localStorage) window.localStorage.removeItem(name);
    } catch {}
    fallback.delete(name);
  },
};

const opKey = (table: OutboxOp['table'], id: string) => `${table}:${id}`;

export interface IronState {
  events: Record<string, DayEvent>;
  weights: Record<string, WeightRecord>;
  /** Archived runs of the plan, keyed by phase id. */
  phases: Record<string, PhaseRecord>;
  /** Pending cloud writes, keyed by table:id. */
  outbox: Record<string, OutboxOp>;
  meta: SyncMeta;

  logEvent: (date: string, status: EventStatus) => void;
  clearEvent: (date: string) => void;
  setWeight: (date: string, kg: number) => void;
  clearWeight: (date: string) => void;
  /** Archive the current run into History and clear the workout log
   *  (weigh-ins are kept). Returns false when there is nothing to archive. */
  startNewPhase: () => boolean;

  completeOps: (keys: string[]) => void;
  applyRemote: (events: RemoteEventRow[], weights: RemoteWeightRow[], phases: RemotePhaseRow[]) => void;
  setMeta: (patch: Partial<SyncMeta>) => void;
  clearAll: () => void;
}

export const useStore = create<IronState>()(
  persist(
    (set) => ({
      events: {},
      weights: {},
      phases: {},
      outbox: {},
      meta: { lastSync: null, lastError: null, syncing: false },

      logEvent: (date, status) =>
        set((s) => ({
          events: { ...s.events, [date]: { status, updatedAt: Date.now() } },
          outbox: { ...s.outbox, [opKey('events', date)]: { table: 'events', id: date } },
        })),

      clearEvent: (date) =>
        set((s) => ({
          events: {
            ...s.events,
            [date]: { status: s.events[date]?.status ?? 'done', updatedAt: Date.now(), deleted: true },
          },
          outbox: { ...s.outbox, [opKey('events', date)]: { table: 'events', id: date } },
        })),

      setWeight: (date, kg) =>
        set((s) => ({
          weights: { ...s.weights, [date]: { kg, updatedAt: Date.now() } },
          outbox: { ...s.outbox, [opKey('weights', date)]: { table: 'weights', id: date } },
        })),

      clearWeight: (date) =>
        set((s) => ({
          weights: {
            ...s.weights,
            [date]: { kg: s.weights[date]?.kg ?? 0, updatedAt: Date.now(), deleted: true },
          },
          outbox: { ...s.outbox, [opKey('weights', date)]: { table: 'weights', id: date } },
        })),

      startNewPhase: () => {
        let archived = false;
        set((s) => {
          const stats = computePhaseStats({ events: s.events, weights: s.weights });
          if (!stats) return s;
          archived = true;

          const id = newPhaseId();
          const phase: PhaseRecord = { id, ...stats, updatedAt: Date.now() };

          // Snapshot the phase, then clear the workout log. Enqueuing an op
          // for every event id makes the push delete the corresponding cloud
          // rows (a missing local record means "remove it remotely"). Weigh-
          // ins are intentionally left untouched.
          const outbox = { ...s.outbox };
          for (const date of Object.keys(s.events)) {
            outbox[opKey('events', date)] = { table: 'events', id: date };
          }
          outbox[opKey('phases', id)] = { table: 'phases', id };

          return { phases: { ...s.phases, [id]: phase }, events: {}, outbox };
        });
        return archived;
      },

      completeOps: (keys) =>
        set((s) => {
          if (!keys.length) return s;
          const outbox = { ...s.outbox };
          for (const k of keys) delete outbox[k];
          return { outbox };
        }),

      applyRemote: (remoteEvents, remoteWeights, remotePhases) =>
        set((s) => {
          const events = { ...s.events };
          const weights = { ...s.weights };
          const phases = { ...s.phases };
          const outbox = { ...s.outbox };
          const enqueue = (table: OutboxOp['table'], id: string) => {
            outbox[opKey(table, id)] = { table, id };
          };

          for (const row of remoteEvents) {
            const remoteAt = Date.parse(row.updated_at);
            const local = events[row.date];
            if (local && local.updatedAt > remoteAt) {
              // Local edit is newer — make sure it gets pushed.
              enqueue('events', row.date);
              continue;
            }
            events[row.date] = { status: row.status, updatedAt: remoteAt };
          }

          for (const row of remoteWeights) {
            const remoteAt = Date.parse(row.updated_at);
            const kg = typeof row.kg === 'string' ? parseFloat(row.kg) : row.kg;
            const local = weights[row.date];
            if (local && local.updatedAt > remoteAt) {
              enqueue('weights', row.date);
              continue;
            }
            weights[row.date] = { kg, updatedAt: remoteAt };
          }

          const num = (v: number | string | null) => (v == null ? null : typeof v === 'string' ? parseFloat(v) : v);
          for (const row of remotePhases) {
            const remoteAt = Date.parse(row.updated_at);
            const local = phases[row.id];
            if (local && local.updatedAt > remoteAt) {
              // Local snapshot is newer — make sure it gets pushed.
              enqueue('phases', row.id);
              continue;
            }
            phases[row.id] = {
              id: row.id,
              planName: row.plan_name,
              startDate: row.start_date,
              endDate: row.end_date,
              startWeight: num(row.start_weight),
              endWeight: num(row.end_weight),
              completed: row.completed,
              completedOn: row.completed_on,
              doneCount: row.done_count,
              planLength: row.plan_length,
              longestStreak: row.longest_streak,
              updatedAt: remoteAt,
            };
          }

          return { events, weights, phases, outbox };
        }),

      setMeta: (patch) => set((s) => ({ meta: { ...s.meta, ...patch } })),

      clearAll: () =>
        set((s) => {
          const outbox: Record<string, OutboxOp> = {};
          for (const id of Object.keys(s.events)) outbox[opKey('events', id)] = { table: 'events', id };
          for (const id of Object.keys(s.weights)) outbox[opKey('weights', id)] = { table: 'weights', id };
          for (const id of Object.keys(s.phases)) outbox[opKey('phases', id)] = { table: 'phases', id };
          return { events: {}, weights: {}, phases: {}, outbox };
        }),
    }),
    {
      name: 'iron-store-v1',
      storage: createJSONStorage(() => storage),
      partialize: (s) => ({ events: s.events, weights: s.weights, phases: s.phases, outbox: s.outbox }),
    }
  )
);
