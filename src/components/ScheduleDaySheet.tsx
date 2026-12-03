import { useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { NeonButton } from './NeonButton';
import { Sheet } from './Sheet';
import { WORKOUT_LIBRARY, WORKOUT_NAMES } from '@/lib/plan';
import { useStore } from '@/lib/store';
import type { PlanDay, Schedule } from '@/lib/types';
import { C, F, label as labelStyle, radius } from '@/lib/theme';

export function ScheduleDaySheet({
  schedule,
  day,
  onClose,
  onSaved,
}: {
  schedule: Schedule;
  day: PlanDay | null;
  onClose: () => void;
  onSaved?: (result: { scheduleName: string; forked: boolean }) => void;
}) {
  const updateScheduleDay = useStore((s) => s.updateScheduleDay);

  const [title, setTitle] = useState(day?.title ?? '');
  const [duration, setDuration] = useState(day?.duration ?? '30 min');
  const [equipment, setEquipment] = useState(day?.equipment ?? '');
  const [desc, setDesc] = useState(day?.desc ?? '');
  const [rest, setRest] = useState(day?.rest ?? false);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!day) return null;

  const chooseWorkout = (name: string) => {
    const info = WORKOUT_LIBRARY[name];
    setTitle(name);
    setDesc(info?.desc ?? '');
    setEquipment(info?.equipment ?? '');
    setDuration('30 min');
    setRest(name === 'Rest or Dynamix');
    setPickerOpen(false);
    setError(null);
  };

  const save = () => {
    const clean = title.trim();
    if (!clean) {
      setError('Give the workout a title.');
      return;
    }
    const result = updateScheduleDay(schedule.id, day.day, {
      title: clean,
      duration: duration.trim() || '30 min',
      equipment: equipment.trim(),
      desc: desc.trim(),
      rest,
    });
    onSaved?.({ scheduleName: result.scheduleName, forked: result.forked });
    onClose();
  };

  return (
    <Sheet visible={Boolean(day)} onClose={onClose}>
      <Text style={styles.eyebrow}>
        WEEK {day.week} · DAY {day.day}
      </Text>
      <Text style={styles.heading}>Edit workout</Text>
      <Text style={styles.sub}>
        {schedule.name} · {day.block === 1 ? 'Block 1' : `Block ${day.block}`}
      </Text>

      <View style={styles.field}>
        <Text style={labelStyle}>Workout</Text>
        <Pressable
          onPress={() => setPickerOpen((open) => !open)}
          style={styles.pickerButton}
        >
          <Text style={styles.pickerValue}>{title || 'Choose a workout'}</Text>
          <Text style={styles.pickerChev}>{pickerOpen ? '▴' : '▾'}</Text>
        </Pressable>
        {pickerOpen ? (
          <View style={styles.pickerGrid}>
            {WORKOUT_NAMES.map((name) => {
              const selected = name === title;
              return (
                <Pressable
                  key={name}
                  onPress={() => chooseWorkout(name)}
                  style={[styles.pickChip, selected && styles.pickChipActive]}
                >
                  <Text style={[styles.pickChipText, selected && styles.pickChipTextActive]}>
                    {name}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        ) : null}
      </View>

      <View style={styles.field}>
        <Text style={labelStyle}>Title</Text>
        <TextInput
          value={title}
          onChangeText={(text) => {
            setTitle(text);
            setError(null);
          }}
          placeholder="Workout title"
          placeholderTextColor={C.textFaint}
          style={styles.input}
        />
      </View>

      <View style={styles.twoCol}>
        <View style={[styles.field, { flex: 1 }]}>
          <Text style={labelStyle}>Duration</Text>
          <TextInput
            value={duration}
            onChangeText={setDuration}
            placeholder="30 min"
            placeholderTextColor={C.textFaint}
            style={styles.input}
          />
        </View>
        <View style={[styles.field, { flex: 1.6 }]}>
          <Text style={labelStyle}>Equipment</Text>
          <TextInput
            value={equipment}
            onChangeText={setEquipment}
            placeholder="Dumbbells · Mat"
            placeholderTextColor={C.textFaint}
            style={styles.input}
          />
        </View>
      </View>

      <View style={styles.field}>
        <Text style={labelStyle}>Description</Text>
        <TextInput
          value={desc}
          onChangeText={setDesc}
          placeholder="One-line workout summary"
          placeholderTextColor={C.textFaint}
          multiline
          style={[styles.input, styles.multiline]}
        />
      </View>

      <Pressable onPress={() => setRest((r) => !r)} style={styles.restRow}>
        <View style={[styles.checkbox, rest && styles.checkboxOn]}>
          {rest ? <Text style={styles.checkboxMark}>✓</Text> : null}
        </View>
        <View style={{ flex: 1 }}>
          <Text style={styles.restTitle}>Rest day</Text>
          <Text style={styles.restSub}>
            “Done” means rested or did the optional workout; skips never carry over.
          </Text>
        </View>
      </Pressable>

      {error ? <Text style={styles.error}>{error}</Text> : null}

      <Text style={styles.forkNote}>
        {schedule.builtin
          ? `Saving creates a custom copy of ${schedule.name} and makes it your active program.`
          : 'Saving updates this custom schedule and your current program.'}
      </Text>

      <View style={styles.actions}>
        <NeonButton label="Cancel" variant="ghost" onPress={onClose} style={{ flex: 1 }} />
        <NeonButton label="Save day" onPress={save} style={{ flex: 1.4 }} />
      </View>
    </Sheet>
  );
}

const styles = StyleSheet.create({
  eyebrow: {
    fontFamily: F.display,
    fontSize: 10,
    fontWeight: '600',
    letterSpacing: 1.6,
    color: C.green,
  },
  heading: {
    fontFamily: F.display,
    fontSize: 24,
    fontWeight: '700',
    color: C.text,
    marginTop: 6,
  },
  sub: { fontSize: 12.5, color: C.textDim, marginTop: 4 },
  field: { marginTop: 16 },
  input: {
    marginTop: 7,
    backgroundColor: C.cardAlt,
    borderWidth: 1,
    borderColor: C.border,
    borderRadius: radius.md,
    paddingHorizontal: 14,
    paddingVertical: 11,
    color: C.text,
    fontFamily: F.display,
    fontSize: 14,
    fontWeight: '500',
    outlineStyle: 'none',
  } as any,
  multiline: { minHeight: 64, textAlignVertical: 'top' },
  twoCol: { flexDirection: 'row', gap: 10 },
  pickerButton: {
    marginTop: 7,
    backgroundColor: C.cardAlt,
    borderWidth: 1,
    borderColor: C.border,
    borderRadius: radius.md,
    paddingHorizontal: 14,
    paddingVertical: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  pickerValue: {
    flex: 1,
    fontFamily: F.display,
    fontSize: 14,
    fontWeight: '600',
    color: C.text,
  },
  pickerChev: { color: C.textDim, fontSize: 14 },
  pickerGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 7, marginTop: 9 },
  pickChip: {
    borderWidth: 1,
    borderColor: C.border,
    borderRadius: radius.pill,
    paddingHorizontal: 10,
    paddingVertical: 6,
    backgroundColor: C.cardAlt,
  },
  pickChipActive: { borderColor: C.greenSoft, backgroundColor: C.greenFaint },
  pickChipText: { fontSize: 11.5, color: C.textDim },
  pickChipTextActive: { color: C.green },
  restRow: { flexDirection: 'row', alignItems: 'center', gap: 12, marginTop: 18 },
  checkbox: {
    width: 24,
    height: 24,
    borderRadius: 7,
    borderWidth: 1,
    borderColor: C.borderStrong,
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkboxOn: { backgroundColor: C.greenFaint, borderColor: C.greenSoft },
  checkboxMark: { color: C.green, fontSize: 14, fontWeight: '700' },
  restTitle: { fontFamily: F.display, fontSize: 13, fontWeight: '600', color: C.text },
  restSub: { fontSize: 11.5, color: C.textFaint, marginTop: 2, lineHeight: 16 },
  error: { fontSize: 12, color: C.pink, marginTop: 10 },
  forkNote: { fontSize: 11.5, color: C.textFaint, lineHeight: 16, marginTop: 16 },
  actions: { flexDirection: 'row', gap: 10, marginTop: 16 },
});
