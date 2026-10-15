import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import type {
  DayEvent,
  EventStatus,
  OutboxOp,
  RemoteEventRow,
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
  /** Pending cloud writes, keyed by table:id. */
  outbox: Record<string, OutboxOp>;
  meta: SyncMeta;

  logEvent: (date: string, status: EventStatus) => void;
  clearEvent: (date: string) => void;
  setWeight: (date: string, kg: number) => void;
  clearWeight: (date: string) => void;

  completeOps: (keys: string[]) => void;
  applyRemote: (events: RemoteEventRow[], weights: RemoteWeightRow[]) => void;
  setMeta: (patch: Partial<SyncMeta>) => void;
  clearAll: () => void;
}

export const useStore = create<IronState>()(
  persist(
    (set) => ({
      events: {},
      weights: {},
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

      completeOps: (keys) =>
        set((s) => {
          if (!keys.length) return s;
          const outbox = { ...s.outbox };
          for (const k of keys) delete outbox[k];
          return { outbox };
        }),

      applyRemote: (remoteEvents, remoteWeights) =>
        set((s) => {
          const events = { ...s.events };
          const weights = { ...s.weights };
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

          return { events, weights, outbox };
        }),

      setMeta: (patch) => set((s) => ({ meta: { ...s.meta, ...patch } })),

      clearAll: () =>
        set((s) => {
          const outbox: Record<string, OutboxOp> = {};
          for (const id of Object.keys(s.events)) outbox[opKey('events', id)] = { table: 'events', id };
          for (const id of Object.keys(s.weights)) outbox[opKey('weights', id)] = { table: 'weights', id };
          return { events: {}, weights: {}, outbox };
        }),
    }),
    {
      name: 'iron-store-v1',
      storage: createJSONStorage(() => storage),
      partialize: (s) => ({ events: s.events, weights: s.weights, outbox: s.outbox }),
    }
  )
);
