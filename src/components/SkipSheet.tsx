import { Pressable, StyleSheet, Text } from 'react-native';
import { NeonButton } from './NeonButton';
import { Sheet } from './Sheet';
import { C, F, radius } from '@/lib/theme';

export function SkipSheet({
  visible,
  onClose,
  onCarry,
  onDrop,
  workoutTitle,
  nextNumber,
}: {
  visible: boolean;
  onClose: () => void;
  onCarry: () => void;
  onDrop: () => void;
  workoutTitle: string;
  nextNumber: number;
}) {
  return (
    <Sheet visible={visible} onClose={onClose}>
      <Text style={styles.title}>Skip workout?</Text>
      <Text style={styles.workout}>{workoutTitle}</Text>

      <Pressable onPress={onCarry} style={[styles.option, styles.carry]}>
        <Text style={styles.carryTitle}>Carry over to tomorrow</Text>
        <Text style={styles.optionSub}>Do this workout next time you train — the plan pauses.</Text>
      </Pressable>

      <Pressable onPress={onDrop} style={[styles.option, styles.drop]}>
        <Text style={styles.dropTitle}>Drop it — move to next workout</Text>
        <Text style={styles.optionSub}>
          Tomorrow becomes Day {nextNumber}. Today still counts as skipped.
        </Text>
      </Pressable>

      <NeonButton label="Cancel" variant="ghost" onPress={onClose} style={{ marginTop: 12 }} />
    </Sheet>
  );
}

const styles = StyleSheet.create({
  title: {
    fontFamily: F.display,
    fontSize: 20,
    fontWeight: '700',
    color: C.text,
    marginBottom: 2,
  },
  workout: {
    fontFamily: F.display,
    fontSize: 13,
    color: C.textDim,
    marginBottom: 16,
    letterSpacing: 0.4,
  },
  option: {
    borderRadius: radius.md,
    borderWidth: 1,
    padding: 16,
    marginBottom: 10,
  },
  carry: {
    backgroundColor: C.greenFaint,
    borderColor: C.greenSoft,
  },
  drop: {
    backgroundColor: C.pinkFaint,
    borderColor: C.pinkSoft,
  },
  carryTitle: {
    fontFamily: F.display,
    fontSize: 15,
    fontWeight: '700',
    color: C.green,
    marginBottom: 3,
  },
  dropTitle: {
    fontFamily: F.display,
    fontSize: 15,
    fontWeight: '700',
    color: C.pink,
    marginBottom: 3,
  },
  optionSub: {
    fontSize: 12.5,
    color: C.textDim,
    lineHeight: 18,
  },
});
