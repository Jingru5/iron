import { Pressable, StyleSheet, Text, TextStyle, ViewStyle } from 'react-native';
import { C, F, glow, radius } from '@/lib/theme';

type Variant = 'primary' | 'pink' | 'ghost' | 'dark';

export function NeonButton({
  label,
  sub,
  onPress,
  variant = 'primary',
  disabled,
  style,
}: {
  label: string;
  sub?: string;
  onPress: () => void;
  variant?: Variant;
  disabled?: boolean;
  style?: ViewStyle | ViewStyle[];
}) {
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      style={({ pressed }) => [
        styles.base,
        variants[variant],
        variant === 'primary' && glow(C.green, 20, 0.4),
        disabled && styles.disabled,
        pressed && styles.pressed,
        style as ViewStyle,
      ]}
    >
      <Text style={[styles.label, labelStyles[variant]]}>{label}</Text>
      {sub ? <Text style={[styles.sub, subStyles[variant]]}>{sub}</Text> : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  base: {
    borderRadius: radius.md,
    paddingVertical: 15,
    paddingHorizontal: 18,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
  },
  label: {
    fontFamily: F.display,
    fontSize: 14,
    fontWeight: '700',
    letterSpacing: 1.6,
    textTransform: 'uppercase',
    textAlign: 'center',
  },
  sub: {
    fontSize: 12,
    marginTop: 3,
    textAlign: 'center',
  },
  pressed: { opacity: 0.8 },
  disabled: { opacity: 0.35 },
});

const variants: Record<Variant, ViewStyle> = {
  primary: { backgroundColor: C.green, borderColor: C.green },
  pink: { backgroundColor: C.pinkFaint, borderColor: C.pinkSoft },
  ghost: { backgroundColor: 'transparent', borderColor: C.border },
  dark: { backgroundColor: C.cardAlt, borderColor: C.border },
};

const labelStyles: Record<Variant, TextStyle> = {
  primary: { color: '#000000' },
  pink: { color: C.pink },
  ghost: { color: C.textDim },
  dark: { color: C.text },
};

const subStyles: Record<Variant, TextStyle> = {
  primary: { color: 'rgba(0,0,0,0.65)' },
  pink: { color: 'rgba(255,46,151,0.75)' },
  ghost: { color: C.textFaint },
  dark: { color: C.textDim },
};
