import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import { computePhaseStats, newPhaseId } from './phase';
import {
  BUILTIN_SCHEDULES,
  DEFAULT_SCHEDULE_ID,
  copySchedule,
  resolveSchedule,
} from './plan';
import type {
  CustomSchedule,
  DayEvent,
  EventStatus,
  OutboxOp,
  PhaseRecord,
  PlanDay,
  PlanState,
  RemoteEventRow,
  RemotePhaseRow,
  RemotePlanRow,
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

function enqueuePlan(outbox: Record<string, OutboxOp>) {
  outbox[opKey('plan', 'state')] = { table: 'plan', id: 'state' };
}

/** Parse the jsonb document returned by PostgREST, keeping only sane rows. */
function parseCustomSchedules(
  value: RemotePlanRow['custom_schedules'] | null | undefined
): Record<string, CustomSchedule> {
  if (!value) return {};
  let raw: unknown = value;
  if (typeof value === 'string') {
    try {
      raw = JSON.parse(value);
    } catch {
      return {};
    }
  }
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return {};

  const out: Record<string, CustomSchedule> = {};
  for (const [id, item] of Object.entries(raw as Record<string, unknown>)) {
    if (!item || typeof item !== 'object') continue;
    const rec = item as Partial<CustomSchedule>;
    if (typeof rec.name !== 'string' || !Array.isArray(rec.days) || !rec.days.length) continue;
    out[id] = {
      id,
      name: rec.name,
      description: typeof rec.description === 'string' ? rec.description : '',
      days: rec.days as PlanDay[],
      builtin: false,
      sourceId: typeof rec.sourceId === 'string' ? rec.sourceId : undefined,
      updatedAt: typeof rec.updatedAt === 'number' ? rec.updatedAt : 0,
    };
  }
  return out;
}

const initialPlan: PlanState = {
  activeScheduleId: DEFAULT_SCHEDULE_ID,
  customSchedules: {},
  updatedAt: 0,
};

export interface IronState {
  events: Record<string, DayEvent>;
  weights: Record<string, WeightRecord>;
  /** Archived runs of the plan, keyed by phase id. */
  phases: Record<string, PhaseRecord>;
  /** Active schedule + the user's custom schedules. */
  plan: PlanState;
  /** Pending cloud writes, keyed by table:id. */
  outbox: Record<string, OutboxOp>;
  meta: SyncMeta;

  logEvent: (date: string, status: EventStatus) => void;
  clearEvent: (date: string) => void;
  setWeight: (date: string, kg: number) => void;
  clearWeight: (date: string) => void;
  /** Select a schedule without touching the workout log. */
  selectSchedule: (id: string) => void;
  /** Edit one day. Editing a built-in preset forks it into a custom copy and
   *  switches the active program to that copy. */
  updateScheduleDay: (
    scheduleId: string,
    day: number,
    patch: Partial<PlanDay>
  ) => { scheduleId: string; scheduleName: string; forked: boolean };
  /** Archive the current run into History and clear the workout log
   *  (weigh-ins are kept). Pass a schedule id to start the next run on a
   *  different schedule. Returns false when there was nothing to archive. */
  startNewPhase: (scheduleId?: string) => boolean;
  /** Remove one of the user's custom schedules. The active schedule cannot
   *  be deleted — switch programs first. */
  deleteSchedule: (id: string) => boolean;

  completeOps: (keys: string[]) => void;
  applyRemote: (
    events: RemoteEventRow[],
    weights: RemoteWeightRow[],
    phases: RemotePhaseRow[],
    plan?: RemotePlanRow[]
  ) => void;
  setMeta: (patch: Partial<SyncMeta>) => void;
  clearAll: () => void;
}

export const useStore = create<IronState>()(
  persist(
    (set) => ({
      events: {},
      weights: {},
      phases: {},
      plan: initialPlan,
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

      selectSchedule: (id) =>
        set((s) => {
          if (id === s.plan.activeScheduleId) return s;
          const custom = s.plan.customSchedules[id];
          if (!BUILTIN_SCHEDULES[id] && !(custom && custom.days.length)) return s;
          const outbox = { ...s.outbox };
          enqueuePlan(outbox);
          return {
            plan: { ...s.plan, activeScheduleId: id, updatedAt: Date.now() },
            outbox,
          };
        }),

      updateScheduleDay: (scheduleId, day, patch) => {
        let result = {
          scheduleId,
          scheduleName: resolveSchedule(scheduleId).name,
          forked: false,
        };
        set((s) => {
          const builtin = BUILTIN_SCHEDULES[scheduleId];
          const existing = s.plan.customSchedules[scheduleId];
          const base = builtin ?? existing;
          if (!base) return s;

          const forked = Boolean(builtin);
          const copy = forked ? copySchedule(base, s.plan.customSchedules) : (existing as CustomSchedule);
          const next: CustomSchedule = {
            ...copy,
            days: copy.days.map((d) =>
              d.day === day
                ? { ...d, ...patch, day: d.day, week: d.week, block: d.block, recovery: d.recovery, peak: d.peak }
                : d
            ),
            updatedAt: Date.now(),
          };
          const customSchedules = { ...s.plan.customSchedules, [next.id]: next };
          const outbox = { ...s.outbox };
          enqueuePlan(outbox);
          result = { scheduleId: next.id, scheduleName: next.name, forked };

          return {
            plan: { activeScheduleId: next.id, customSchedules, updatedAt: Date.now() },
            outbox,
          };
        });
        return result;
      },

      startNewPhase: (scheduleId) => {
        let archived = false;
        set((s) => {
          const current = resolveSchedule(s.plan.activeScheduleId, s.plan.customSchedules);
          const requested = scheduleId ?? s.plan.activeScheduleId;
          const requestedCustom = s.plan.customSchedules[requested];
          const nextId =
            BUILTIN_SCHEDULES[requested] || (requestedCustom && requestedCustom.days.length)
              ? requested
              : s.plan.activeScheduleId;
          const stats = computePhaseStats({ events: s.events, weights: s.weights, schedule: current });
          const changed = nextId !== s.plan.activeScheduleId;
          const outbox = { ...s.outbox };

          if (!stats) {
            if (!changed) return s;
            enqueuePlan(outbox);
            return {
              plan: { ...s.plan, activeScheduleId: nextId, updatedAt: Date.now() },
              outbox,
            };
          }

          archived = true;
          const id = newPhaseId();
          const phase: PhaseRecord = { id, ...stats, updatedAt: Date.now() };

          // Snapshot the phase, then clear the workout log. Enqueuing an op
          // for every event id makes the push delete the corresponding cloud
          // rows (a missing local record means "remove it remotely"). Weigh-
          // ins are intentionally left untouched.
          for (const date of Object.keys(s.events)) {
            outbox[opKey('events', date)] = { table: 'events', id: date };
          }
          outbox[opKey('phases', id)] = { table: 'phases', id };
          if (changed) enqueuePlan(outbox);

          return {
            phases: { ...s.phases, [id]: phase },
            events: {},
            outbox,
            plan: changed ? { ...s.plan, activeScheduleId: nextId, updatedAt: Date.now() } : s.plan,
          };
        });
        return archived;
      },

      deleteSchedule: (id) => {
        let deleted = false;
        set((s) => {
          if (!s.plan.customSchedules[id] || id === s.plan.activeScheduleId) return s;
          const customSchedules = { ...s.plan.customSchedules };
          delete customSchedules[id];
          const outbox = { ...s.outbox };
          enqueuePlan(outbox);
          deleted = true;
          return {
            plan: { ...s.plan, customSchedules, updatedAt: Date.now() },
            outbox,
          };
        });
        return deleted;
      },

      completeOps: (keys) =>
        set((s) => {
          if (!keys.length) return s;
          const outbox = { ...s.outbox };
          for (const k of keys) delete outbox[k];
          return { outbox };
        }),

      applyRemote: (remoteEvents, remoteWeights, remotePhases, remotePlan = []) =>
        set((s) => {
          const events = { ...s.events };
          const weights = { ...s.weights };
          const phases = { ...s.phases };
          let plan = s.plan;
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

          const remoteState = remotePlan[0];
          if (remoteState) {
            const remoteAt = Date.parse(remoteState.updated_at);
            if (plan.updatedAt > remoteAt) {
              // Local schedule changes are newer — make sure they get pushed.
              enqueue('plan', 'state');
            } else {
              const customSchedules = parseCustomSchedules(remoteState.custom_schedules);
              const remoteActive = remoteState.active_schedule_id;
              const activeScheduleId =
                BUILTIN_SCHEDULES[remoteActive] || customSchedules[remoteActive]
                  ? remoteActive
                  : DEFAULT_SCHEDULE_ID;
              plan = {
                activeScheduleId,
                customSchedules,
                updatedAt: remoteAt,
              };
            }
          }

          return { events, weights, phases, plan, outbox };
        }),

      setMeta: (patch) => set((s) => ({ meta: { ...s.meta, ...patch } })),

      clearAll: () =>
        set((s) => {
          const outbox: Record<string, OutboxOp> = {};
          for (const id of Object.keys(s.events)) outbox[opKey('events', id)] = { table: 'events', id };
          for (const id of Object.keys(s.weights)) outbox[opKey('weights', id)] = { table: 'weights', id };
          for (const id of Object.keys(s.phases)) outbox[opKey('phases', id)] = { table: 'phases', id };
          enqueuePlan(outbox);
          return {
            events: {},
            weights: {},
            phases: {},
            plan: { ...initialPlan, updatedAt: Date.now() },
            outbox,
          };
        }),
    }),
    {
      name: 'iron-store-v1',
      storage: createJSONStorage(() => storage),
      partialize: (s) => ({
        events: s.events,
        weights: s.weights,
        phases: s.phases,
        plan: s.plan,
        outbox: s.outbox,
      }),
    }
  )
);
