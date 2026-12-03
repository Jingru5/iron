// Queue engine. The workout queue is derived by replaying the event log:
//
//   done / skip_drop  → the date consumed the current plan day, queue advances
//   skip_carry        → the date consumed it as "skipped" but the queue stays put,
//                       so the same workout comes back the next day (carried)
//   reset             → history up to and including this date is kept; Day 1
//                       restarts the next day
//   missed (no event, past)  → nothing advances; the day shows as missed
//   pending (no event, today) → today's workout, not logged yet
//
// Because everything is derived, editing history (e.g. fixing a forgotten day)
// automatically re-derives what "today's workout" is. That's intentional.

import { addDays, today } from './date';
import type { DayEvent } from './types';

export type DayStatus =
  | 'done'
  | 'skip_carry'
  | 'skip_drop'
  | 'reset'
  | 'missed'
  | 'pending'
  | 'scheduled';

export interface DerivedDay {
  date: string;
  planDay: number;
  status: DayStatus;
  /** Set when this day's workout is a carried-over one (from this date). */
  carriedFrom?: string;
  /** How many times the workout has been carried so far. */
  carryCount?: number;
}

export interface ActiveCarry {
  planDay: number;
  fromDate: string;
  count: number;
}

export interface Derivation {
  days: Map<string, DerivedDay>;
  /** Plan day for the next (unlogged) day after the walked range. */
  pointer: number;
  startDate: string;
  activeCarry: ActiveCarry | null;
}

/** Derive day-by-day state from the event log, walking from the plan start
 *  through `to` (inclusive). Dates after today are treated as scheduled.
 *  `planLength` is the number of days in the active schedule. */
export function derive(
  events: Record<string, DayEvent>,
  to: string,
  planLength: number
): Derivation {
  const t = today();
  const eventDates = Object.entries(events)
    .filter(([, e]) => !e.deleted)
    .map(([d]) => d)
    .sort();
  const startDate = eventDates.length ? eventDates[0] : t;

  const days = new Map<string, DerivedDay>();
  if (startDate > to) return { days, pointer: 1, startDate, activeCarry: null };

  let pointer = 1;
  let carry: ActiveCarry | null = null;

  for (let d = startDate; d <= to; d = addDays(d, 1)) {
    const ev = events[d];
    const isFuture = d > t;
    const status: DayStatus = isFuture
      ? 'scheduled'
      : ev && !ev.deleted
        ? ev.status
        : d === t
          ? 'pending'
          : 'missed';

    days.set(d, {
      date: d,
      planDay: pointer,
      status,
      carriedFrom: carry ? carry.fromDate : undefined,
      carryCount: carry ? carry.count : undefined,
    });

    if (status === 'done' || status === 'skip_drop') {
      carry = null;
      pointer = pointer >= planLength ? 1 : pointer + 1;
    } else if (status === 'skip_carry') {
      carry = {
        planDay: pointer,
        fromDate: d,
        count: (carry && carry.planDay === pointer ? carry.count : 0) + 1,
      };
    } else if (status === 'reset') {
      carry = null;
      pointer = 1;
    }
    // 'missed', 'pending' and 'scheduled' leave the pointer where it is.
  }

  return { days, pointer, startDate, activeCarry: carry };
}

/** Today's derived state plus the full derivation through today. */
export function todayState(events: Record<string, DayEvent>, planLength: number) {
  const t = today();
  const derivation = derive(events, t, planLength);
  const day = derivation.days.get(t);
  return { t, derivation, day };
}
