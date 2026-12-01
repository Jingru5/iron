export type EventStatus = 'done' | 'skip_carry' | 'skip_drop' | 'reset';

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

export type SyncTable = 'events' | 'weights' | 'phases';

export interface OutboxOp {
  table: SyncTable;
  /** date key yyyy-mm-dd for events/weights; phase id for phases */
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
