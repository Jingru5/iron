import { useMemo } from 'react';
import { resolveSchedule, scheduleList } from './plan';
import { useStore } from './store';
import type { Schedule } from './types';

/** The active schedule (built-in preset or the user's custom copy). */
export function useActiveSchedule(): Schedule {
  const activeId = useStore((s) => s.plan.activeScheduleId);
  const customSchedules = useStore((s) => s.plan.customSchedules);
  return useMemo(() => resolveSchedule(activeId, customSchedules), [activeId, customSchedules]);
}

/** Presets followed by the user's custom schedules. */
export function useSchedules(): Schedule[] {
  const customSchedules = useStore((s) => s.plan.customSchedules);
  return useMemo(() => scheduleList(customSchedules), [customSchedules]);
}
