import { StyleSheet, Text, View } from 'react-native';
import { NeonButton } from './NeonButton';
import { Sheet } from './Sheet';
import { fmtLong } from '@/lib/date';
import { planDay, weekTag } from '@/lib/plan';
import type { DerivedDay } from '@/lib/queue';
import { useStore } from '@/lib/store';
import { C, F, label as labelStyle, radius } from '@/lib/theme';

const STATUS_TEXT: Record<string, string> = {
  done: 'Completed',
  skip_carry: 'Skipped — carried over',
  skip_drop: 'Skipped — dropped',
  reset: 'Plan restarted here',
  missed: 'Missed (nothing logged)',
  pending: 'Not logged yet',
  scheduled: 'Scheduled',
};

export function DaySheet({
  date,
  day,
  onClose,
}: {
  date: string | null;
  day: DerivedDay | undefined;
  onClose: () => void;
}) {
  const logEvent = useStore((s) => s.logEvent);
  const clearEvent = useStore((s) => s.clearEvent);

  if (!date) return null;

  const plan = day ? planDay(day.planDay) : null;
  const editable = date <= new Date().toLocaleDateString('en-CA');
  const current = day?.status;

  const act = (fn: () => void) => {
    fn();
    onClose();
  };

  return (
    <Sheet visible={Boolean(date)} onClose={onClose}>
      <Text style={styles.date}>{fmtLong(date)}</Text>

      {day && plan ? (
        <>
          <View style={styles.chips}>
            <View style={styles.chip}>
              <Text style={[labelStyle, styles.chipTextGreen]}>DAY {day.planDay}</Text>
            </View>
            <View style={styles.chip}>
              <Text style={[labelStyle, { color: C.textDim }]}>WEEK {plan.week}</Text>
            </View>
            <View style={styles.chip}>
              <Text style={[labelStyle, { color: C.textDim }]}>{weekTag(plan)}</Text>
            </View>
          </View>

          <Text style={styles.title}>{plan.title}</Text>
          <Text style={styles.meta}>
            {plan.duration}
            {plan.equipment ? ` · ${plan.equipment}` : ''}
          </Text>
          {plan.desc ? <Text style={styles.desc}>{plan.desc}</Text> : null}

          <Text style={[labelStyle, { marginTop: 16, marginBottom: 10 }]}>
            {STATUS_TEXT[current ?? 'pending']}
            {day.carriedFrom ? ` · carried from ${day.carriedFrom.slice(5)}` : ''}
          </Text>

          {editable ? (
            <View style={styles.actions}>
              <NeonButton
                label="Done"
                variant={current === 'done' ? 'primary' : 'dark'}
                onPress={() => act(() => logEvent(date, 'done'))}
                style={styles.actionBtn}
              />
              <NeonButton
                label="Skip · Carry"
                variant={current === 'skip_carry' ? 'pink' : 'dark'}
                onPress={() => act(() => logEvent(date, 'skip_carry'))}
                style={styles.actionBtn}
              />
              <NeonButton
                label="Skip · Drop"
                variant={current === 'skip_drop' ? 'pink' : 'dark'}
                onPress={() => act(() => logEvent(date, 'skip_drop'))}
                style={styles.actionBtn}
              />
              <NeonButton
                label="Clear"
                variant="ghost"
                onPress={() => act(() => clearEvent(date))}
                style={styles.actionBtn}
              />
            </View>
          ) : (
            <Text style={styles.future}>Future day — nothing to log yet.</Text>
          )}

          {plan.rest ? (
            <Text style={styles.note}>
              Rest days: “Done” means you rested or did Dynamix. Skips never carry over on rest
              days.
            </Text>
          ) : null}
        </>
      ) : (
        <Text style={styles.future}>Before the plan started (or outside the schedule).</Text>
      )}
    </Sheet>
  );
}

const styles = StyleSheet.create({
  date: {
    fontFamily: F.display,
    fontSize: 18,
    fontWeight: '700',
    color: C.text,
    marginBottom: 14,
  },
  chips: { flexDirection: 'row', gap: 8, marginBottom: 12, flexWrap: 'wrap' },
  chip: {
    borderWidth: 1,
    borderColor: C.border,
    borderRadius: radius.pill,
    paddingHorizontal: 10,
    paddingVertical: 4,
    backgroundColor: C.cardAlt,
  },
  chipTextGreen: { color: C.green },
  title: {
    fontFamily: F.display,
    fontSize: 24,
    fontWeight: '700',
    color: C.text,
    letterSpacing: 0.2,
  },
  meta: { fontSize: 12.5, color: C.textDim, marginTop: 4 },
  desc: { fontSize: 13, color: C.textFaint, marginTop: 6 },
  actions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  actionBtn: { flexGrow: 1, flexBasis: '45%', paddingVertical: 13 },
  future: { color: C.textFaint, fontSize: 13 },
  note: { fontSize: 11.5, color: C.textFaint, marginTop: 14, lineHeight: 16 },
});
