import { ReactNode } from 'react';
import { StyleSheet, Text, TextStyle, View, ViewStyle } from 'react-native';
import { C, label as labelStyle, radius } from '@/lib/theme';

export function Card({
  children,
  style,
  border,
}: {
  children: ReactNode;
  style?: ViewStyle | (ViewStyle | false | undefined)[];
  border?: string;
}) {
  return <View style={[styles.card, border ? { borderColor: border } : null, style as ViewStyle]}>{children}</View>;
}

export function SectionLabel({ children, color, style }: { children: ReactNode; color?: string; style?: TextStyle }) {
  return <Text style={[labelStyle, color ? { color } : null, style]}>{children}</Text>;
}

export function Divider() {
  return <View style={styles.divider} />;
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: C.card,
    borderColor: C.border,
    borderWidth: 1,
    borderRadius: radius.lg,
    padding: 18,
  },
  divider: {
    height: 1,
    backgroundColor: C.border,
    marginVertical: 12,
  },
});
