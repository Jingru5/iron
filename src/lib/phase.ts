// Phase statistics — a snapshot of a finished run of the plan.
//
// When the user starts a new phase (store.startNewPhase), we walk the
// derived queue once and freeze the numbers into a PhaseRecord:
//
//   completed      → all plan days were marked "done" at least once
//   completedOn    → the date the last missing plan day was marked done
//   longestStreak  → consecutive calendar days with status "done"
//                    (skips, carries, resets and misses break a streak)
//   start/end weight → first/last weigh-in inside the phase date range

import { addDays, today } from './date';
import { derive } from './queue';
import { weightEntries } from './weightStats';
import type { DayEvent, PhaseRecord, Schedule, WeightRecord } from './types';

/** The snapshotable part of a PhaseRecord (no id / sync timestamp). */
export type PhaseStats = Omit<PhaseRecord, 'id' | 'updatedAt'>;

/** Inclusive calendar-day count between two yyyy-mm-dd keys (≥ 1). */
export function calendarDays(from: string, to: string): number {
  const ms = Date.parse(to) - Date.parse(from);
  return Math.max(1, Math.round(ms / 86400000) + 1);
}

/** Ids are client-generated text keys (the cloud primary key is user_id+id). */
export function newPhaseId(): string {
  return `p-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

/** Compute the stats for the phase running from the first logged day up to
 *  `to` (the archive date). Returns null when there is nothing to archive. */
export function computePhaseStats({
  events,
  weights,
  schedule,
  to = today(),
}: {
  events: Record<string, DayEvent>;
  weights: Record<string, WeightRecord>;
  schedule: Schedule;
  to?: string;
}): PhaseStats | null {
  const eventDates = Object.entries(events)
    .filter(([, e]) => !e.deleted)
    .map(([d]) => d)
    .sort();
  if (!eventDates.length) return null;

  const startDate = eventDates[0];
  const endDate = to >= startDate ? to : startDate;
  const planLength = schedule.days.length;
  const derivation = derive(events, endDate, planLength);

  let streak = 0;
  let longestStreak = 0;
  let completedOn: string | null = null;
  const donePlanDays = new Set<number>();

  for (let d = startDate; d <= endDate; d = addDays(d, 1)) {
    const day = derivation.days.get(d);
    if (!day) continue;
    if (day.status === 'done') {
      streak += 1;
      if (streak > longestStreak) longestStreak = streak;
      donePlanDays.add(day.planDay);
      if (completedOn === null && donePlanDays.size >= planLength) completedOn = d;
    } else {
      streak = 0;
    }
  }

  const points = weightEntries(weights).filter((p) => p.date >= startDate && p.date <= endDate);
  const first = points[0];
  const last = points[points.length - 1];

  return {
    planName: schedule.name,
    startDate,
    endDate,
    startWeight: first ? first.kg : null,
    endWeight: last ? last.kg : null,
    completed: completedOn !== null,
    completedOn,
    doneCount: donePlanDays.size,
    planLength,
    longestStreak,
  };
}
