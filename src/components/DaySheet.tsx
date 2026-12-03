import { useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { NeonButton } from './NeonButton';
import { Sheet } from './Sheet';
import { fmtLong, today as todayKey } from '@/lib/date';
import { getPlanDay, weekTag } from '@/lib/plan';
import type { DerivedDay } from '@/lib/queue';
import { useStore } from '@/lib/store';
import { useActiveSchedule } from '@/lib/useSchedule';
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
  const weights = useStore((s) => s.weights);
  const setWeight = useStore((s) => s.setWeight);
  const clearWeight = useStore((s) => s.clearWeight);
  const schedule = useActiveSchedule();

  const weightEntry = date ? weights[date] : undefined;
  const loggedWeight =
    weightEntry && !weightEntry.deleted && weightEntry.kg > 0 ? weightEntry : undefined;

  const [weightDraft, setWeightDraft] = useState<{ date: string; value: string } | null>(null);
  const [weightError, setWeightError] = useState<{ date: string; message: string } | null>(null);

  const weightInput =
    weightDraft && weightDraft.date === date
      ? weightDraft.value
      : loggedWeight
        ? loggedWeight.kg.toFixed(1)
        : '';

  if (!date) return null;

  const plan = day ? getPlanDay(schedule, day.planDay) : null;
  const editable = date <= todayKey();
  const current = day?.status;

  const act = (fn: () => void) => {
    fn();
    onClose();
  };

  const saveWeight = () => {
    const kg = parseFloat(weightInput.replace(',', '.'));
    if (!Number.isFinite(kg) || kg < 20 || kg > 400) {
      setWeightError({ date, message: 'Enter a weight between 20 and 400 kg.' });
      return;
    }
    setWeight(date, Math.round(kg * 10) / 10);
    setWeightDraft(null);
    setWeightError(null);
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
              {!plan.rest ? (
                <NeonButton
                  label="Skip · Carry"
                  variant={current === 'skip_carry' ? 'pink' : 'dark'}
                  onPress={() => act(() => logEvent(date, 'skip_carry'))}
                  style={styles.actionBtn}
                />
              ) : null}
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

      {editable ? (
        <View style={styles.weight}>
          <View style={styles.weightHead}>
            <Text style={labelStyle}>Bodyweight</Text>
            <Text style={loggedWeight ? styles.weightLogged : styles.weightMissing}>
              {loggedWeight ? `${loggedWeight.kg.toFixed(1)} kg logged` : 'Not logged'}
            </Text>
          </View>
          <Text style={styles.weightHint}>
            {date === todayKey()
              ? 'Log today’s weigh-in.'
              : 'Backfill this day’s weigh-in.'}
          </Text>
          <View style={styles.weightRow}>
            <TextInput
              value={weightInput}
              onChangeText={(text) => {
                setWeightDraft({ date, value: text });
                setWeightError(null);
              }}
              placeholder="0.0"
              placeholderTextColor={C.textFaint}
              keyboardType="decimal-pad"
              inputMode="decimal"
              onSubmitEditing={saveWeight}
              style={styles.weightInput}
            />
            <NeonButton
              label={loggedWeight ? 'Update' : 'Save'}
              variant={loggedWeight ? 'ghost' : 'primary'}
              onPress={saveWeight}
              style={styles.weightBtn}
            />
          </View>
          {weightError?.date === date ? (
            <Text style={styles.weightError}>{weightError.message}</Text>
          ) : null}
          {loggedWeight ? (
            <Pressable
              onPress={() => {
                clearWeight(date);
                setWeightDraft(null);
                setWeightError(null);
              }}
              hitSlop={8}
              style={styles.weightRemove}
            >
              <Text style={styles.weightRemoveText}>Remove weigh-in</Text>
            </Pressable>
          ) : null}
        </View>
      ) : null}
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
  weight: {
    marginTop: 20,
    paddingTop: 18,
    borderTopWidth: 1,
    borderTopColor: C.border,
  },
  weightHead: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  weightLogged: { fontFamily: F.display, fontSize: 12, fontWeight: '600', color: C.cyan },
  weightMissing: { fontSize: 12, color: C.textFaint },
  weightHint: { fontSize: 12.5, color: C.textDim, marginTop: 8 },
  weightRow: { flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 10 },
  weightInput: {
    flex: 1,
    minWidth: 0,
    backgroundColor: C.cardAlt,
    borderWidth: 1,
    borderColor: C.border,
    borderRadius: radius.md,
    paddingHorizontal: 16,
    paddingVertical: 12,
    color: C.text,
    fontFamily: F.display,
    fontSize: 20,
    fontWeight: '600',
    outlineStyle: 'none',
  } as any,
  weightBtn: { paddingVertical: 14, paddingHorizontal: 20 },
  weightError: { fontSize: 12, color: C.pink, marginTop: 8 },
  weightRemove: { alignSelf: 'flex-start', marginTop: 12 },
  weightRemoveText: {
    fontSize: 12,
    color: C.textFaint,
    textDecorationLine: 'underline',
  },
});
