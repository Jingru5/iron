import { Pressable, StyleSheet, Text, View } from 'react-native';
import { monthMatrix, today as todayKey } from '@/lib/date';
import type { DerivedDay } from '@/lib/queue';
import type { WeightRecord } from '@/lib/types';
import { C, F, glow, radius } from '@/lib/theme';

const WEEKDAYS = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];

export function CalendarGrid({
  year,
  month,
  days,
  weights,
  onSelect,
}: {
  year: number;
  month: number;
  days: Map<string, DerivedDay>;
  weights: Record<string, WeightRecord>;
  onSelect: (key: string, day: DerivedDay | undefined) => void;
}) {
  const t = todayKey();
  const rows = monthMatrix(year, month);

  return (
    <View>
      <View style={styles.weekRow}>
        {WEEKDAYS.map((d, i) => (
          <View key={`${d}${i}`} style={styles.headCell}>
            <Text style={styles.headText}>{d}</Text>
          </View>
        ))}
      </View>

      {rows.map((row, ri) => (
        <View key={ri} style={styles.weekRow}>
          {row.map((key, ci) => {
            if (!key) return <View key={`e${ci}`} style={styles.cell} />;
            const day = days.get(key);
            const weight = weights[key];
            const hasWeight = Boolean(weight && !weight.deleted && weight.kg > 0);
            const isToday = key === t;
            const style = cellStyle(day);
            return (
              <Pressable key={key} style={styles.cell} onPress={() => onSelect(key, day)}>
                <View
                  style={[styles.cellInner, style.box, isToday && styles.todayRing, style.box && glow(style.color, 8, 0.2)]}
                >
                  <Text style={[styles.dayText, { color: style.color }]}>{Number(key.slice(-2))}</Text>
                </View>
                {hasWeight ? <View style={styles.weightDot} /> : null}
                {isToday ? <View style={styles.todayDot} /> : null}
              </Pressable>
            );
          })}
        </View>
      ))}
    </View>
  );
}

function cellStyle(day: DerivedDay | undefined): { box: any; color: string } {
  if (!day) return { box: styles.pre, color: '#2E2E36' };
  switch (day.status) {
    case 'done':
      return { box: styles.done, color: C.green };
    case 'skip_carry':
    case 'skip_drop':
      return { box: styles.skipped, color: C.pink };
    case 'reset':
      return { box: styles.reset, color: C.cyan };
    case 'missed':
      return { box: styles.missed, color: C.textFaint };
    case 'pending':
      return { box: styles.scheduled, color: C.textFaint };
    default:
      return { box: styles.scheduled, color: '#4A4A54' };
  }
}

const styles = StyleSheet.create({
  weekRow: { flexDirection: 'row' },
  headCell: { flex: 1, alignItems: 'center', paddingVertical: 6 },
  headText: {
    fontFamily: F.display,
    fontSize: 11,
    fontWeight: '600',
    color: C.textFaint,
    letterSpacing: 1,
  },
  cell: { flex: 1, aspectRatio: 1, padding: 3, alignItems: 'center', justifyContent: 'center' },
  cellInner: {
    width: '100%',
    height: '100%',
    borderRadius: radius.sm,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dayText: {
    fontFamily: F.display,
    fontSize: 13,
    fontWeight: '600',
  },
  done: { backgroundColor: C.greenFaint, borderColor: C.greenSoft },
  skipped: { backgroundColor: C.pinkFaint, borderColor: C.pinkSoft },
  reset: { backgroundColor: C.cyanFaint, borderColor: C.cyanSoft },
  missed: { backgroundColor: 'transparent', borderColor: C.missed },
  scheduled: { backgroundColor: 'transparent', borderColor: 'rgba(255,255,255,0.07)' },
  pre: { backgroundColor: 'transparent', borderColor: 'rgba(255,255,255,0.03)' },
  todayRing: { borderWidth: 1.5, borderColor: 'rgba(255,255,255,0.55)' },
  weightDot: {
    position: 'absolute',
    top: 4,
    right: 4,
    width: 4,
    height: 4,
    borderRadius: 2,
    backgroundColor: C.cyan,
  },
  todayDot: {
    position: 'absolute',
    bottom: 0,
    width: 4,
    height: 4,
    borderRadius: 2,
    backgroundColor: '#FFFFFF',
  },
});
