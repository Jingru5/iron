import { addDays } from './date';
import type { WeightRecord } from './types';

export interface WeightPoint {
  date: string;
  kg: number;
}

/** Sorted (ascending) list of real weigh-ins. */
export function weightEntries(weights: Record<string, WeightRecord>): WeightPoint[] {
  return Object.entries(weights)
    .filter(([, w]) => !w.deleted && w.kg > 0)
    .map(([date, w]) => ({ date, kg: w.kg }))
    .sort((a, b) => (a.date < b.date ? -1 : 1));
}

/** Change over the last `days` days: latest entry vs the closest entry at
 *  least `days - 1` days older. Null when there is no comparison point. */
export function deltaDays(points: WeightPoint[], days: number): number | null {
  if (points.length < 2) return null;
  const latest = points[points.length - 1];
  const cutoff = addDays(latest.date, -(days - 1));
  let ref: WeightPoint | null = null;
  for (let i = points.length - 2; i >= 0; i--) {
    if (points[i].date <= cutoff) {
      ref = points[i];
      break;
    }
  }
  if (!ref) return null;
  return latest.kg - ref.kg;
}

export function deltaStart(points: WeightPoint[]): number | null {
  if (points.length < 2) return null;
  return points[points.length - 1].kg - points[0].kg;
}
