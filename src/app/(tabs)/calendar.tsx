import { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { CalendarGrid } from '@/components/CalendarGrid';
import { Card } from '@/components/Card';
import { DaySheet } from '@/components/DaySheet';
import { dateKey, monthDays, monthLabel } from '@/lib/date';
import { DerivedDay, derive } from '@/lib/queue';
import { useStore } from '@/lib/store';
import { useActiveSchedule } from '@/lib/useSchedule';
import { C, F, radius } from '@/lib/theme';

export default function CalendarScreen() {
  const events = useStore((s) => s.events);
  const weights = useStore((s) => s.weights);
  const schedule = useActiveSchedule();
  const planLength = schedule.days.length;
  const [ym, setYm] = useState(() => ({ y: new Date().getFullYear(), m: new Date().getMonth() }));
  const [selected, setSelected] = useState<{ date: string; day?: DerivedDay } | null>(null);

  const monthEnd = dateKey(new Date(ym.y, ym.m + 1, 0));
  const derivation = useMemo(
    () => derive(events, monthEnd, planLength),
    [events, monthEnd, planLength]
  );

  const stats = useMemo(() => {
    let done = 0;
    let skipped = 0;
    let missed = 0;
    for (const k of monthDays(ym.y, ym.m)) {
      const d = derivation.days.get(k);
      if (!d) continue;
      if (d.status === 'done') done++;
      else if (d.status === 'skip_carry' || d.status === 'skip_drop') skipped++;
      else if (d.status === 'missed') missed++;
    }
    return { done, skipped, missed };
  }, [derivation, ym]);

  const shift = (n: number) =>
    setYm((prev) => {
      const d = new Date(prev.y, prev.m + n, 1);
      return { y: d.getFullYear(), m: d.getMonth() };
    });

  return (
    <SafeAreaView edges={['top']} style={styles.safe}>
      <ScrollView contentContainerStyle={styles.scroll}>
        <Text style={styles.screenTitle}>CALENDAR</Text>

        <Card>
          <View style={styles.monthNav}>
            <Pressable onPress={() => shift(-1)} hitSlop={14} style={styles.navBtn}>
              <Text style={styles.navText}>‹</Text>
            </Pressable>
            <Text style={styles.monthLabel}>{monthLabel(ym.y, ym.m)}</Text>
            <Pressable onPress={() => shift(1)} hitSlop={14} style={styles.navBtn}>
              <Text style={styles.navText}>›</Text>
            </Pressable>
          </View>

          <CalendarGrid
            year={ym.y}
            month={ym.m}
            days={derivation.days}
            weights={weights}
            onSelect={(k, d) => setSelected({ date: k, day: d })}
          />

          <View style={styles.legend}>
            <LegendDot color={C.green} label="Done" />
            <LegendDot color={C.pink} label="Skipped" />
            <LegendDot color={C.missed} label="Missed" />
            <LegendDot color={C.cyan} label="Weigh-in" />
            <LegendDot color="rgba(255,255,255,0.3)" label="Upcoming" />
          </View>

          <Text style={styles.statsLine}>
            {stats.done} done · {stats.skipped} skipped · {stats.missed} missed
          </Text>
        </Card>

        <Text style={styles.hint}>
          Tap any day to view it, fix its workout log, or backfill a missed weigh-in. Workout
          edits re-derive your queue.
        </Text>
      </ScrollView>

      <DaySheet
        key={selected?.date ?? 'closed'}
        date={selected?.date ?? null}
        day={selected?.day}
        onClose={() => setSelected(null)}
      />
    </SafeAreaView>
  );
}

function LegendDot({ color, label: text }: { color: string; label: string }) {
  return (
    <View style={styles.legendItem}>
      <View style={[styles.legendDot, { backgroundColor: color }]} />
      <Text style={styles.legendText}>{text}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: C.bg },
  scroll: { padding: 20, gap: 16, paddingBottom: 40 },
  screenTitle: {
    fontFamily: F.display,
    fontSize: 22,
    fontWeight: '700',
    letterSpacing: 5,
    color: C.text,
  },
  monthNav: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  navBtn: {
    width: 36,
    height: 36,
    borderRadius: radius.sm,
    borderWidth: 1,
    borderColor: C.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  navText: { color: C.textDim, fontSize: 20, lineHeight: 22, fontFamily: F.display },
  monthLabel: { fontFamily: F.display, fontSize: 16, fontWeight: '700', color: C.text, letterSpacing: 0.5 },
  legend: { flexDirection: 'row', flexWrap: 'wrap', gap: 14, marginTop: 14 },
  legendItem: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  legendDot: { width: 8, height: 8, borderRadius: 4 },
  legendText: { fontSize: 11, color: C.textDim, letterSpacing: 0.4 },
  statsLine: {
    fontFamily: F.display,
    fontSize: 12,
    color: C.textDim,
    marginTop: 14,
    letterSpacing: 0.5,
  },
  hint: { fontSize: 12, color: C.textFaint, lineHeight: 18, textAlign: 'center' },
});
