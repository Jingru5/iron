import { useMemo } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Card, SectionLabel } from '@/components/Card';
import { fmt } from '@/lib/date';
import { calendarDays } from '@/lib/phase';
import { useStore } from '@/lib/store';
import { C, F } from '@/lib/theme';
import type { PhaseRecord } from '@/lib/types';

const fmtDay = (k: string) => fmt(k, { month: 'short', day: 'numeric', year: 'numeric' });
const fmtShortDate = (k: string) => fmt(k, { month: 'short', day: 'numeric' });
const dayStr = (n: number) => `${n} day${n === 1 ? '' : 's'}`;

export default function HistoryScreen() {
  const phases = useStore((s) => s.phases);

  const list = useMemo(
    () =>
      Object.values(phases).sort((a, b) =>
        a.startDate === b.startDate ? b.updatedAt - a.updatedAt : a.startDate < b.startDate ? 1 : -1
      ),
    [phases]
  );

  return (
    <SafeAreaView edges={['top']} style={styles.safe}>
      <ScrollView contentContainerStyle={styles.scroll}>
        <Text style={styles.screenTitle}>HISTORY</Text>
        <Text style={styles.sub}>
          {list.length === 0
            ? 'No archived phases yet'
            : `${list.length} archived phase${list.length === 1 ? '' : 's'} · newest first`}
        </Text>

        {list.length === 0 ? (
          <Card>
            <SectionLabel color={C.cyan}>How it works</SectionLabel>
            <Text style={styles.empty}>
              When you finish a run — or just want a fresh start — use “Start new phase” in
              Settings. It archives the run here (dates, weights, streak and completion) before
              clearing your workout log, so history is never lost. Weigh-ins stay on the Weight
              tab.
            </Text>
          </Card>
        ) : (
          list.map((p) => <PhaseCard key={p.id} phase={p} />)
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

function PhaseCard({ phase: p }: { phase: PhaseRecord }) {
  const finished = p.completed && p.completedOn;
  // Completed phases are measured to the completion date; open ones to the archive date.
  const days = calendarDays(p.startDate, finished ? (p.completedOn as string) : p.endDate);
  const delta =
    p.startWeight != null && p.endWeight != null ? p.endWeight - p.startWeight : null;

  return (
    <Card border={p.completed ? C.greenSoft : undefined}>
      <View style={styles.headRow}>
        <Text style={styles.planName} numberOfLines={2}>
          {p.planName}
        </Text>
        <View style={[styles.pill, p.completed ? styles.pillDone : styles.pillOpen]}>
          <Text style={[styles.pillText, { color: p.completed ? C.green : C.pink }]}>
            {p.completed ? 'COMPLETE' : 'INCOMPLETE'}
          </Text>
        </View>
      </View>
      <Text style={styles.dates}>
        {fmtShortDate(p.startDate)} – {fmtDay(p.endDate)}
      </Text>

      <View style={styles.grid}>
        <Stat label={p.completed ? 'Finished in' : 'Elapsed'} value={dayStr(days)} />
        <Stat label="Longest streak" value={dayStr(p.longestStreak)} />
        <Stat label="Workouts done" value={`${p.doneCount}/${p.planLength}`} />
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

      <Text style={styles.note}>
        {finished
          ? `All ${p.planLength} workouts marked done on ${fmtDay(p.completedOn as string)}.`
          : `${p.doneCount} of ${p.planLength} workouts marked done — not finished.`}
      </Text>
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
