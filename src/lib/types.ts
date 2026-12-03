export type EventStatus = 'done' | 'skip_carry' | 'skip_drop' | 'reset';

/** One day in a workout schedule. */
export interface PlanDay {
  /** 1-based position in the schedule */
  day: number;
  week: number;
  block: number;
  recovery: boolean;
  peak: boolean;
  /** "Rest or Dynamix" days: resting counts as done; skipping never carries over. */
  rest: boolean;
  title: string;
  desc: string;
  equipment: string;
  duration: string;
}

/** A workout schedule — either a built-in preset or a user-customized copy. */
export interface Schedule {
  id: string;
  name: string;
  description: string;
  days: PlanDay[];
  /** True for the presets shipped in code; false for user copies. */
  builtin: boolean;
  /** For custom copies, the schedule they were forked from. */
  sourceId?: string;
}

/** A user-customized schedule persisted and synced with the rest of the data. */
export interface CustomSchedule extends Schedule {
  builtin: false;
  updatedAt: number;
}

/** Active schedule + the user's custom schedules. Synced as one LWW document. */
export interface PlanState {
  activeScheduleId: string;
  customSchedules: Record<string, CustomSchedule>;
  /** epoch ms; 0 means the user has never changed the plan locally. */
  updatedAt: number;
}

/** One event per calendar date. `deleted` is a local tombstone so a cleared
 *  day cannot be resurrected by an older cloud copy during sync. */
export interface DayEvent {
  status: EventStatus;
  /** epoch ms (client clock) — used for last-write-wins sync */
  updatedAt: number;
  deleted?: boolean;
}

export interface WeightRecord {
  kg: number;
  updatedAt: number;
  deleted?: boolean;
}

/** One archived run of the plan ("phase"). Immutable once created: the stats
 *  are snapshotted when the user starts a new phase. */
export interface PhaseRecord {
  id: string;
  planName: string;
  startDate: string;
  endDate: string;
  startWeight: number | null;
  endWeight: number | null;
  /** All plan workouts were marked done at least once (see phase.ts). */
  completed: boolean;
  /** Date the last missing workout was marked done; null unless completed. */
  completedOn: string | null;
  doneCount: number;
  planLength: number;
  longestStreak: number;
  /** epoch ms (client clock) — used for last-write-wins sync */
  updatedAt: number;
}

export type SyncTable = 'events' | 'weights' | 'phases' | 'plan';

export interface OutboxOp {
  table: SyncTable;
  /** date key yyyy-mm-dd for events/weights; phase id for phases; 'state' for plan */
  id: string;
}

export interface SyncMeta {
  lastSync: number | null;
  lastError: string | null;
  syncing: boolean;
}

/** Row shapes as returned by Supabase / PostgREST */
export interface RemoteEventRow {
  date: string;
  status: EventStatus;
  updated_at: string;
}

export interface RemoteWeightRow {
  date: string;
  kg: number | string;
  updated_at: string;
}

/** Row shape as returned by Supabase / PostgREST for the plan_state table */
export interface RemotePlanRow {
  active_schedule_id: string;
  custom_schedules: Record<string, CustomSchedule> | string;
  updated_at: string;
}

/** Row shape as returned by Supabase / PostgREST for the phases table */
export interface RemotePhaseRow {
  id: string;
  plan_name: string;
  start_date: string;
  end_date: string;
  start_weight: number | string | null;
  end_weight: number | string | null;
  completed: boolean;
  completed_on: string | null;
  done_count: number;
  plan_length: number;
  longest_streak: number;
  updated_at: string;
}
