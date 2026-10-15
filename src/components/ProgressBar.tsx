import { StyleSheet, View } from 'react-native';
import { C, glow, radius } from '@/lib/theme';

export function ProgressBar({ value, color = C.green }: { value: number; color?: string }) {
  const pct = Math.max(0, Math.min(1, value));
  return (
    <View style={styles.track}>
      <View
        style={[styles.fill, { width: `${pct * 100}%` as unknown as number, backgroundColor: color }, glow(color, 10, 0.5)]}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  track: {
    height: 8,
    borderRadius: radius.pill,
    backgroundColor: 'rgba(255,255,255,0.06)',
    overflow: 'hidden',
  },
  fill: {
    height: '100%',
    borderRadius: radius.pill,
  },
});
