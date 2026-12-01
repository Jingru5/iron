// ============================================================
// P90X3 Classic — 13 weeks × 7 days = 91 plan days.
//
// The plan is an ordered queue: each day you do the next workout in
// sequence. Skipping with "carry over" delays the queue; completing or
// dropping advances it (see queue.ts). After the final day it starts over.
//
// Structure:
//   Block 1:  weeks 1-3  + recovery week 4
//   Block 2:  weeks 5-7  + recovery week 8
//   Block 3:  weeks 9-12 + peak week 13
// ============================================================

export interface PlanDay {
  /** 1..91 — position in the workout queue */
  day: number;
  week: number; // 1..13
  block: number; // 1..3
  recovery: boolean; // weeks 4 & 8
  peak: boolean; // week 13
  /** "Rest or Dynamix" days: resting counts as done; skipping never carries over. */
  rest: boolean;
  title: string;
  desc: string;
  equipment: string;
  duration: string;
}

interface WorkoutInfo {
  desc: string;
  equipment: string;
}

const DURATION = '30 min';

const WORKOUT_INFO: Record<string, WorkoutInfo> = {
  'Total Synergistics': { desc: 'Total-body resistance circuit', equipment: 'Dumbbells · Pull-up bar' },
  'Agility X': { desc: 'Plyometric agility drills', equipment: 'Open floor space' },
  'X3 Yoga': { desc: '30-minute power yoga flow', equipment: 'Mat' },
  'The Challenge': { desc: 'Push-ups and pull-ups, your choice of reps', equipment: 'Pull-up bar · Mat' },
  CVX: { desc: 'Cardio intervals with a light weight', equipment: '1 dumbbell' },
  'The Warrior': { desc: 'Upper body, core and cardio mix', equipment: 'Dumbbells · Mat' },
  'Rest or Dynamix': { desc: 'Rest day — or optional Dynamix to stay loose', equipment: 'Your choice' },
  Isometrix: { desc: 'Isometric holds for balance and strength', equipment: 'Mat' },
  Dynamix: { desc: 'Dynamic mobility and stretching', equipment: 'Mat' },
  Accelerator: { desc: 'Cardio-sculpt intervals', equipment: 'Light dumbbells · Mat' },
  'Pilates X': { desc: 'Core-focused Pilates', equipment: 'Mat' },
  'Eccentric Upper': { desc: 'Slow-tempo eccentric upper body', equipment: 'Dumbbells · Pull-up bar' },
  Triometrics: { desc: 'Plyometric legs at three speeds', equipment: 'Open floor space' },
  'Eccentric Lower': { desc: 'Slow-tempo eccentric lower body', equipment: 'Dumbbells' },
  Incinerator: { desc: 'Heavy-weight, high-rep upper-body burner', equipment: 'Dumbbells · Pull-up bar' },
  MMX: { desc: 'Mixed martial arts cardio', equipment: 'Open floor space' },
  Decelerator: { desc: 'Speed, agility and deceleration control', equipment: 'Dumbbells · Open floor space' },
  'Dynamix Test / Fit Test': { desc: 'Final test day — record your numbers', equipment: 'Pull-up bar · Open floor space' },
};

// Week templates -------------------------------------------------------------

const W123 = ['Total Synergistics', 'Agility X', 'X3 Yoga', 'The Challenge', 'CVX', 'The Warrior', 'Rest or Dynamix'];
const W456 = ['Eccentric Upper', 'Triometrics', 'X3 Yoga', 'Eccentric Lower', 'Incinerator', 'MMX', 'Rest or Dynamix'];
const RECOVERY = ['Isometrix', 'Dynamix', 'Accelerator', 'Pilates X', 'CVX', 'X3 Yoga', 'Dynamix'];
const W9_11 = ['Decelerator', 'Agility X', 'The Challenge', 'X3 Yoga', 'Triometrics', 'Total Synergistics', 'Dynamix'];
const W10_12 = ['Decelerator', 'MMX', 'Eccentric Upper', 'Triometrics', 'Pilates X', 'Eccentric Lower', 'Dynamix'];
const W13 = ['Isometrix', 'Accelerator', 'Pilates X', 'X3 Yoga', 'Dynamix', 'Dynamix', 'Dynamix Test / Fit Test'];

interface WeekSpec {
  block: number;
  recovery?: boolean;
  peak?: boolean;
  workouts: string[];
}

const WEEK_SPECS: WeekSpec[] = [
  { block: 1, workouts: W123 }, // week 1
  { block: 1, workouts: W123 }, // week 2
  { block: 1, workouts: W123 }, // week 3
  { block: 1, recovery: true, workouts: RECOVERY }, // week 4
  { block: 2, workouts: W456 }, // week 5
  { block: 2, workouts: W456 }, // week 6
  { block: 2, workouts: W456 }, // week 7
  { block: 2, recovery: true, workouts: RECOVERY }, // week 8
  { block: 3, workouts: W9_11 }, // week 9
  { block: 3, workouts: W10_12 }, // week 10
  { block: 3, workouts: W9_11 }, // week 11
  { block: 3, workouts: W10_12 }, // week 12
  { block: 3, peak: true, workouts: W13 }, // week 13
];

export const PLAN_DAYS: PlanDay[] = (() => {
  const days: PlanDay[] = [];
  WEEK_SPECS.forEach((week, wi) => {
    week.workouts.forEach((title, di) => {
      const info = WORKOUT_INFO[title];
      const rest = title === 'Rest or Dynamix';
      days.push({
        day: wi * 7 + di + 1,
        week: wi + 1,
        block: week.block,
        recovery: Boolean(week.recovery),
        peak: Boolean(week.peak),
        rest,
        title,
        desc: info?.desc ?? '',
        equipment: info?.equipment ?? '',
        duration: DURATION,
      });
    });
  });
  return days;
})();

export const PLAN_LENGTH = PLAN_DAYS.length; // 91

/** Stored on every archived phase record so History can label past runs.
 *  Future plans/schedules just supply their own name here. */
export const PLAN_NAME = 'P90X3 Classic Schedule';

/** Plan day for a 1-based day number, wrapped into the plan length. */
export function planDay(n: number): PlanDay {
  const i = (((n - 1) % PLAN_LENGTH) + PLAN_LENGTH) % PLAN_LENGTH;
  return PLAN_DAYS[i];
}

export function nextDayNumber(n: number): number {
  return n >= PLAN_LENGTH ? 1 : n + 1;
}

export function weekTag(d: PlanDay): string {
  if (d.recovery) return 'Recovery Week';
  if (d.peak) return 'Peak Week';
  return `Block ${d.block}`;
}
