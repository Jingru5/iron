import { useMemo } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Card, SectionLabel } from '@/components/Card';
import { fmt } from '@/lib/date';
import { calendarDays, computePhaseStats, type PhaseStats } from '@/lib/phase';
import { useStore } from '@/lib/store';
import { useActiveSchedule } from '@/lib/useSchedule';
import { C, F } from '@/lib/theme';

const fmtDay = (k: string) => fmt(k, { month: 'short', day: 'numeric', year: 'numeric' });
const fmtShortDate = (k: string) => fmt(k, { month: 'short', day: 'numeric' });
const dayStr = (n: number) => `${n} day${n === 1 ? '' : 's'}`;

type PhaseStatus = 'complete' | 'incomplete' | 'current';

export default function HistoryScreen() {
  const events = useStore((s) => s.events);
  const weights = useStore((s) => s.weights);
  const phases = useStore((s) => s.phases);
  const schedule = useActiveSchedule();

  // The ongoing run is never stored — it's derived live from the event log
  // and disappears once the program is archived from the Plan tab.
  const current = useMemo(
    () => computePhaseStats({ events, weights, schedule }),
    [events, weights, schedule]
  );

  const list = useMemo(
    () =>
      Object.values(phases).sort((a, b) =>
        a.startDate === b.startDate ? b.updatedAt - a.updatedAt : a.startDate < b.startDate ? 1 : -1
      ),
    [phases]
  );

  const archived = list.length;
  const sub = current
    ? `Current run in progress${archived ? ` · ${archived} archived phase${archived === 1 ? '' : 's'}` : ''}`
    : archived
      ? `${archived} archived phase${archived === 1 ? '' : 's'} · newest first`
      : 'No archived phases yet';

  return (
    <SafeAreaView edges={['top']} style={styles.safe}>
      <ScrollView contentContainerStyle={styles.scroll}>
        <Text style={styles.screenTitle}>HISTORY</Text>
        <Text style={styles.sub}>{sub}</Text>

        {current ? <PhaseCard phase={current} status="current" /> : null}

        {list.map((p) => (
          <PhaseCard key={p.id} phase={p} status={p.completed ? 'complete' : 'incomplete'} />
        ))}

        {archived === 0 ? (
          <Card>
            <SectionLabel color={C.cyan}>How it works</SectionLabel>
            <Text style={styles.empty}>
              When you finish a run — or just want a fresh start — use “Complete program” on the
              Plan tab. It archives the run here (dates, weights, streak and completion) before
              clearing your workout log, so history is never lost. Weigh-ins stay on the Weight
              tab.
            </Text>
          </Card>
        ) : null}
      </ScrollView>
    </SafeAreaView>
  );
}

function PhaseCard({ phase: p, status }: { phase: PhaseStats; status: PhaseStatus }) {
  const finished = status === 'complete' && p.completedOn;
  // Completed phases are measured to the completion date; open ones to today.
  const days = calendarDays(p.startDate, finished ? (p.completedOn as string) : p.endDate);
  const delta =
    p.startWeight != null && p.endWeight != null ? p.endWeight - p.startWeight : null;

  const label = status === 'complete' ? 'COMPLETE' : status === 'incomplete' ? 'INCOMPLETE' : 'IN PROGRESS';
  const tone = status === 'complete' ? C.green : status === 'incomplete' ? C.pink : C.cyan;
  const border = status === 'complete' ? C.greenSoft : status === 'incomplete' ? undefined : C.cyanSoft;
  const pill =
    status === 'complete' ? styles.pillDone : status === 'incomplete' ? styles.pillOpen : styles.pillCurrent;

  const note = finished
    ? `All ${p.planLength} workouts marked done on ${fmtDay(p.completedOn as string)}.`
    : status === 'current'
      ? p.completed
        ? `All ${p.planLength} workouts done — start a new phase to archive this run.`
        : `In progress — ${p.doneCount} of ${p.planLength} workouts marked done so far.`
      : `${p.doneCount} of ${p.planLength} workouts marked done — not finished.`;

  return (
    <Card border={border}>
      <View style={styles.headRow}>
        <Text style={styles.planName} numberOfLines={2}>
          {p.planName}
        </Text>
        <View style={[styles.pill, pill]}>
          <Text style={[styles.pillText, { color: tone }]}>{label}</Text>
        </View>
      </View>
      <Text style={styles.dates}>
        {fmtShortDate(p.startDate)} – {status === 'current' ? 'today' : fmtDay(p.endDate)}
      </Text>

      <View style={styles.grid}>
        <Stat label={status === 'complete' ? 'Finished in' : 'Elapsed'} value={dayStr(days)} />
        <Stat label="Streak" value={dayStr(p.longestStreak)} />
        <Stat label="Workouts" value={`${p.doneCount}/${p.planLength}`} />
      </View>
      <View style={styles.grid}>
        <Stat label="Start weight" value={p.startWeight != null ? `${p.startWeight.toFixed(1)} kg` : '—'} />
        <Stat label="End weight" value={p.endWeight != null ? `${p.endWeight.toFixed(1)} kg` : '—'} />
        <Stat
          label="Change"
          value={delta != null ? `${delta > 0 ? '+' : ''}${delta.toFixed(1)} kg` : '—'}
          color={delta == null ? undefined : delta < 0 ? C.green : delta > 0 ? C.pink : C.textDim}
        />
      </View>

      <Text style={styles.note}>{note}</Text>
    </Card>
  );
}

function Stat({ label, value, color }: { label: string; value: string; color?: string }) {
  return (
    <View style={styles.stat}>
      <SectionLabel>{label}</SectionLabel>
      <Text style={[styles.statValue, color ? { color } : null]} numberOfLines={1}>
        {value}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: C.bg },
  scroll: { padding: 20, gap: 14, paddingBottom: 40 },
  screenTitle: {
    fontFamily: F.display,
    fontSize: 22,
    fontWeight: '700',
    letterSpacing: 5,
    color: C.text,
  },
  sub: { fontSize: 12.5, color: C.textDim, marginTop: -6 },
  empty: { fontSize: 12.5, color: C.textDim, lineHeight: 19, marginTop: 8 },
  headRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 10 },
  planName: {
    flex: 1,
    fontFamily: F.display,
    fontSize: 15,
    fontWeight: '700',
    color: C.text,
    lineHeight: 20,
  },
  pill: {
    borderRadius: 999,
    borderWidth: 1,
    paddingHorizontal: 8,
    paddingVertical: 3,
  },
  pillDone: { borderColor: C.greenSoft, backgroundColor: C.greenFaint },
  pillOpen: { borderColor: C.pinkSoft, backgroundColor: C.pinkFaint },
  pillCurrent: { borderColor: C.cyanSoft, backgroundColor: C.cyanFaint },
  pillText: { fontFamily: F.display, fontSize: 9.5, fontWeight: '700', letterSpacing: 1.2 },
  dates: { fontSize: 12.5, color: C.textDim, marginTop: 6 },
  grid: { flexDirection: 'row', gap: 10, marginTop: 14 },
  stat: { flex: 1 },
  statValue: {
    fontFamily: F.display,
    fontSize: 14,
    fontWeight: '700',
    color: C.text,
    marginTop: 4,
  },
  note: { fontSize: 11.5, color: C.textFaint, lineHeight: 16, marginTop: 12 },
});
