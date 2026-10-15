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

export type SyncTable = 'events' | 'weights';

export interface OutboxOp {
  table: SyncTable;
  /** date key yyyy-mm-dd */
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
