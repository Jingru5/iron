// ============================================================
// P90X3 schedules.
//
// A schedule is an ordered queue of 91 plan days (13 weeks × 7).
// The built-in presets are Classic (strength-focused), Lean
// (cardio/mobility-focused), Mass (muscle-building), and Doubles
// (Classic plus extra cardio). Users can customize any day; the first
// edit forks the preset into a custom schedule so the preset stays
// pristine.
//
// The plan is not tied to calendar dates: each day you do the next
// workout in sequence. Skipping with "carry over" delays the queue;
// completing or dropping advances it (see queue.ts).
// ============================================================

import type { CustomSchedule, PlanDay, Schedule } from './types';

interface WorkoutInfo {
  desc: string;
  equipment: string;
}

const DURATION = '30 min';

/** Workouts available in the P90X3 library (also used by the day editor). */
export const WORKOUT_LIBRARY: Record<string, WorkoutInfo> = {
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

export const WORKOUT_NAMES = Object.keys(WORKOUT_LIBRARY);

/** Resolve a single workout or a "Workout + Workout" doubles session. */
function workoutInfo(title: string): WorkoutInfo | undefined {
  const direct = WORKOUT_LIBRARY[title];
  if (direct) return direct;

  const parts = title.split(' + ');
  if (parts.length < 2) return undefined;
  const infos = parts
    .map((part) => WORKOUT_LIBRARY[part])
    .filter((info): info is WorkoutInfo => Boolean(info));
  if (infos.length !== parts.length) return undefined;

  return {
    desc: `Doubles session — ${parts.join(' + ')}`,
    equipment: [...new Set(infos.map((info) => info.equipment))].join(' · '),
  };
}

function isDoublesDay(title: string): boolean {
  return title.includes(' + ');
}

// Week templates -------------------------------------------------------------

const CLASSIC_W123 = ['Total Synergistics', 'Agility X', 'X3 Yoga', 'The Challenge', 'CVX', 'The Warrior', 'Rest or Dynamix'];
const CLASSIC_W456 = ['Eccentric Upper', 'Triometrics', 'X3 Yoga', 'Eccentric Lower', 'Incinerator', 'MMX', 'Rest or Dynamix'];
const CLASSIC_RECOVERY = ['Isometrix', 'Dynamix', 'Accelerator', 'Pilates X', 'CVX', 'X3 Yoga', 'Dynamix'];
const CLASSIC_W9_11 = ['Decelerator', 'Agility X', 'The Challenge', 'X3 Yoga', 'Triometrics', 'Total Synergistics', 'Dynamix'];
const CLASSIC_W10_12 = ['Decelerator', 'MMX', 'Eccentric Upper', 'Triometrics', 'Pilates X', 'Eccentric Lower', 'Dynamix'];
const CLASSIC_W13 = ['Isometrix', 'Accelerator', 'Pilates X', 'X3 Yoga', 'Dynamix', 'Dynamix', 'Dynamix Test / Fit Test'];

const LEAN_W123 = ['Accelerator', 'The Warrior', 'X3 Yoga', 'CVX', 'Isometrix', 'Agility X', 'Dynamix'];
const LEAN_W456 = ['Triometrics', 'The Warrior', 'X3 Yoga', 'MMX', 'Incinerator', 'CVX', 'Dynamix'];
const LEAN_RECOVERY_1 = ['Isometrix', 'Dynamix', 'Accelerator', 'Pilates X', 'Agility X', 'X3 Yoga', 'Dynamix'];
const LEAN_RECOVERY_2 = ['Isometrix', 'Dynamix', 'Accelerator', 'Pilates X', 'CVX', 'X3 Yoga', 'Dynamix'];
const LEAN_W9_11 = ['Decelerator', 'MMX', 'Eccentric Lower', 'X3 Yoga', 'Triometrics', 'Eccentric Upper', 'Dynamix'];
const LEAN_W10_12 = ['MMX', 'Decelerator', 'Triometrics', 'Pilates X', 'Decelerator', 'CVX', 'Dynamix'];
const LEAN_W13 = ['Isometrix', 'Accelerator', 'Pilates X', 'X3 Yoga', 'Dynamix', 'Dynamix', 'Rest or Dynamix'];

const MASS_W123 = ['Total Synergistics', 'Agility X', 'X3 Yoga', 'The Challenge', 'Pilates X', 'Incinerator', 'Rest or Dynamix'];
const MASS_RECOVERY_1 = ['Isometrix', 'Dynamix', 'The Warrior', 'Pilates X', 'Agility X', 'X3 Yoga', 'Rest or Dynamix'];
const MASS_W567 = ['Eccentric Upper', 'Eccentric Lower', 'X3 Yoga', 'Eccentric Upper', 'Eccentric Lower', 'MMX', 'Rest or Dynamix'];
const MASS_RECOVERY_2 = ['Isometrix', 'Dynamix', 'The Warrior', 'Pilates X', 'Decelerator', 'X3 Yoga', 'Rest or Dynamix'];
const MASS_W9_11 = MASS_W567;
const MASS_W10_12 = MASS_W123;
const MASS_W13 = ['Isometrix', 'X3 Yoga', 'Decelerator', 'Eccentric Lower', 'Eccentric Upper', 'Rest or Dynamix', 'Dynamix Test / Fit Test'];

const DOUBLES_W123 = ['Total Synergistics', 'Agility X + Dynamix', 'X3 Yoga', 'The Challenge', 'CVX + Dynamix', 'The Warrior', 'Dynamix'];
const DOUBLES_RECOVERY_1 = ['Isometrix', 'Dynamix', 'Accelerator', 'Pilates X', 'CVX', 'X3 Yoga', 'Dynamix'];
const DOUBLES_W567 = [
  'Eccentric Upper + Accelerator',
  'Triometrics',
  'X3 Yoga',
  'Eccentric Lower + CVX',
  'Incinerator + Isometrix',
  'MMX + Dynamix',
  'Dynamix',
];
const DOUBLES_RECOVERY_2 = ['Isometrix', 'Dynamix', 'Accelerator', 'Pilates X', 'Agility X + Dynamix', 'X3 Yoga', 'Dynamix'];
const DOUBLES_W9_11 = [
  'Decelerator + Accelerator',
  'MMX + Pilates X',
  'The Challenge + Dynamix',
  'X3 Yoga + Agility X',
  'Triometrics + Isometrix',
  'Total Synergistics + Dynamix',
  'Dynamix',
];
const DOUBLES_W10_12 = [
  'Decelerator + Accelerator',
  'CVX + Pilates X',
  'Eccentric Upper + MMX',
  'Triometrics + Isometrix',
  'X3 Yoga + CVX',
  'Eccentric Lower + Dynamix',
  'Dynamix',
];
const DOUBLES_W13 = ['Isometrix', 'Accelerator', 'Pilates X', 'X3 Yoga', 'Dynamix', 'Dynamix', 'Rest or Dynamix'];

interface WeekSpec {
  block: number;
  recovery?: boolean;
  peak?: boolean;
  workouts: string[];
}

const CLASSIC_WEEKS: WeekSpec[] = [
  { block: 1, workouts: CLASSIC_W123 }, // week 1
  { block: 1, workouts: CLASSIC_W123 }, // week 2
  { block: 1, workouts: CLASSIC_W123 }, // week 3
  { block: 1, recovery: true, workouts: CLASSIC_RECOVERY }, // week 4
  { block: 2, workouts: CLASSIC_W456 }, // week 5
  { block: 2, workouts: CLASSIC_W456 }, // week 6
  { block: 2, workouts: CLASSIC_W456 }, // week 7
  { block: 2, recovery: true, workouts: CLASSIC_RECOVERY }, // week 8
  { block: 3, workouts: CLASSIC_W9_11 }, // week 9
  { block: 3, workouts: CLASSIC_W10_12 }, // week 10
  { block: 3, workouts: CLASSIC_W9_11 }, // week 11
  { block: 3, workouts: CLASSIC_W10_12 }, // week 12
  { block: 3, peak: true, workouts: CLASSIC_W13 }, // week 13
];

const LEAN_WEEKS: WeekSpec[] = [
  { block: 1, workouts: LEAN_W123 }, // week 1
  { block: 1, workouts: LEAN_W123 }, // week 2
  { block: 1, workouts: LEAN_W123 }, // week 3
  { block: 1, recovery: true, workouts: LEAN_RECOVERY_1 }, // week 4
  { block: 2, workouts: LEAN_W456 }, // week 5
  { block: 2, workouts: LEAN_W456 }, // week 6
  { block: 2, workouts: LEAN_W456 }, // week 7
  { block: 2, recovery: true, workouts: LEAN_RECOVERY_2 }, // week 8
  { block: 3, workouts: LEAN_W9_11 }, // week 9
  { block: 3, workouts: LEAN_W10_12 }, // week 10
  { block: 3, workouts: LEAN_W9_11 }, // week 11
  { block: 3, workouts: LEAN_W10_12 }, // week 12
  { block: 3, peak: true, workouts: LEAN_W13 }, // week 13
];

const MASS_WEEKS: WeekSpec[] = [
  { block: 1, workouts: MASS_W123 }, // week 1
  { block: 1, workouts: MASS_W123 }, // week 2
  { block: 1, workouts: MASS_W123 }, // week 3
  { block: 1, recovery: true, workouts: MASS_RECOVERY_1 }, // week 4
  { block: 2, workouts: MASS_W567 }, // week 5
  { block: 2, workouts: MASS_W567 }, // week 6
  { block: 2, workouts: MASS_W567 }, // week 7
  { block: 2, recovery: true, workouts: MASS_RECOVERY_2 }, // week 8
  { block: 3, workouts: MASS_W9_11 }, // week 9
  { block: 3, workouts: MASS_W10_12 }, // week 10
  { block: 3, workouts: MASS_W9_11 }, // week 11
  { block: 3, workouts: MASS_W10_12 }, // week 12
  { block: 3, peak: true, workouts: MASS_W13 }, // week 13
];

const DOUBLES_WEEKS: WeekSpec[] = [
  { block: 1, workouts: DOUBLES_W123 }, // week 1
  { block: 1, workouts: DOUBLES_W123 }, // week 2
  { block: 1, workouts: DOUBLES_W123 }, // week 3
  { block: 1, recovery: true, workouts: DOUBLES_RECOVERY_1 }, // week 4
  { block: 2, workouts: DOUBLES_W567 }, // week 5
  { block: 2, workouts: DOUBLES_W567 }, // week 6
  { block: 2, workouts: DOUBLES_W567 }, // week 7
  { block: 2, recovery: true, workouts: DOUBLES_RECOVERY_2 }, // week 8
  { block: 3, workouts: DOUBLES_W9_11 }, // week 9
  { block: 3, workouts: DOUBLES_W10_12 }, // week 10
  { block: 3, workouts: DOUBLES_W9_11 }, // week 11
  { block: 3, workouts: DOUBLES_W10_12 }, // week 12
  { block: 3, peak: true, workouts: DOUBLES_W13 }, // week 13
];

function buildDays(weeks: WeekSpec[]): PlanDay[] {
  const days: PlanDay[] = [];
  weeks.forEach((week, wi) => {
    week.workouts.forEach((title, di) => {
      const info = workoutInfo(title);
      days.push({
        day: wi * 7 + di + 1,
        week: wi + 1,
        block: week.block,
        recovery: Boolean(week.recovery),
        peak: Boolean(week.peak),
        rest: title === 'Rest or Dynamix',
        title,
        desc: info?.desc ?? '',
        equipment: info?.equipment ?? '',
        duration: isDoublesDay(title) ? '60 min' : DURATION,
      });
    });
  });
  return days;
}

function makeSchedule(id: string, name: string, description: string, weeks: WeekSpec[]): Schedule {
  return { id, name, description, days: buildDays(weeks), builtin: true };
}

export const P90X3_CLASSIC = makeSchedule(
  'p90x3-classic',
  'P90X3 Classic',
  'The original strength-focused P90X3 calendar.',
  CLASSIC_WEEKS
);

export const P90X3_LEAN = makeSchedule(
  'p90x3-lean',
  'P90X3 Lean',
  'Cardio and mobility-focused P90X3 calendar for lean muscle.',
  LEAN_WEEKS
);

export const P90X3_MASS = makeSchedule(
  'p90x3-mass',
  'P90X3 Mass',
  'Heavier resistance volume and repeated lifting for muscle mass.',
  MASS_WEEKS
);

export const P90X3_DOUBLES = makeSchedule(
  'p90x3-doubles',
  'P90X3 Doubles',
  'Classic training plus extra cardio — most days pair two workouts.',
  DOUBLES_WEEKS
);

export const DEFAULT_SCHEDULE_ID = P90X3_CLASSIC.id;

export const BUILTIN_SCHEDULES: Record<string, Schedule> = {
  [P90X3_CLASSIC.id]: P90X3_CLASSIC,
  [P90X3_LEAN.id]: P90X3_LEAN,
  [P90X3_MASS.id]: P90X3_MASS,
  [P90X3_DOUBLES.id]: P90X3_DOUBLES,
};

export const BUILTIN_SCHEDULE_LIST: Schedule[] = [
  P90X3_CLASSIC,
  P90X3_LEAN,
  P90X3_MASS,
  P90X3_DOUBLES,
];

/** Resolve a schedule id, falling back to Classic when the id is unknown. */
export function resolveSchedule(
  id: string,
  customSchedules: Record<string, CustomSchedule> = {}
): Schedule {
  const custom = customSchedules[id];
  if (custom && custom.days.length) return custom;
  return BUILTIN_SCHEDULES[id] ?? P90X3_CLASSIC;
}

/** All schedules in picker order: presets first, then custom plans by name. */
export function scheduleList(customSchedules: Record<string, CustomSchedule>): Schedule[] {
  return [
    ...BUILTIN_SCHEDULE_LIST,
    ...Object.values(customSchedules).sort((a, b) => a.name.localeCompare(b.name)),
  ];
}

/** Plan day for a 1-based day number, wrapped into the schedule length. */
export function getPlanDay(schedule: Schedule, n: number): PlanDay {
  const length = schedule.days.length;
  const i = (((n - 1) % length) + length) % length;
  return schedule.days[i];
}

export function nextDayNumber(n: number, length: number): number {
  return n >= length ? 1 : n + 1;
}

export function weekTag(d: PlanDay): string {
  if (d.recovery) return 'Recovery Week';
  if (d.peak) return 'Peak Week';
  return `Block ${d.block}`;
}

/** Ids are client-generated text keys. */
export function newScheduleId(): string {
  return `s-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

/** Keep generated custom names distinct inside the user's collection. */
export function uniqueScheduleName(
  base: string,
  customSchedules: Record<string, CustomSchedule>
): string {
  const names = new Set(Object.values(customSchedules).map((s) => s.name));
  if (!names.has(base)) return base;
  let n = 2;
  while (names.has(`${base} ${n}`)) n += 1;
  return `${base} ${n}`;
}

/** Fork a schedule into an editable custom copy. */
export function copySchedule(
  base: Schedule,
  customSchedules: Record<string, CustomSchedule>
): CustomSchedule {
  return {
    id: newScheduleId(),
    name: uniqueScheduleName(`${base.name} (Custom)`, customSchedules),
    description: base.description,
    days: base.days.map((d) => ({ ...d })),
    builtin: false,
    sourceId: base.id,
    updatedAt: Date.now(),
  };
}
