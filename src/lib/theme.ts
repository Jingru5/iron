import { Platform, TextStyle } from 'react-native';

export const C = {
  bg: '#000000',
  card: '#0B0B0F',
  cardAlt: '#121218',
  border: 'rgba(255,255,255,0.08)',
  borderStrong: 'rgba(255,255,255,0.16)',
  green: '#39FF14',
  greenSoft: 'rgba(57,255,20,0.55)',
  greenFaint: 'rgba(57,255,20,0.12)',
  pink: '#FF2E97',
  pinkSoft: 'rgba(255,46,151,0.55)',
  pinkFaint: 'rgba(255,46,151,0.14)',
  cyan: '#00E5FF',
  cyanSoft: 'rgba(0,229,255,0.55)',
  cyanFaint: 'rgba(0,229,255,0.12)',
  text: '#F4F4F6',
  textDim: '#9A9AA3',
  textFaint: '#5A5A64',
  missed: '#3C3C46',
};

/** Space Grotesk (self-hosted on web). Falls back to the system font on native. */
export const F = {
  display: Platform.OS === 'web' ? 'Space Grotesk' : undefined,
};

export const radius = { sm: 10, md: 14, lg: 20, pill: 999 };
export const pad = { xs: 6, sm: 10, md: 16, lg: 20, xl: 28 };

export function hexToRgb(hex: string): string {
  const h = hex.replace('#', '');
  const v = h.length === 3 ? h.split('').map((c) => c + c).join('') : h;
  const n = parseInt(v, 16);
  return `${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}`;
}

/** Neon glow (box-shadow on web; safe no-op elsewhere). Spreadable into styles. */
export function glow(color: string, size = 16, alpha = 0.55): { boxShadow?: string } {
  if (Platform.OS !== 'web') return {};
  return { boxShadow: `0 0 ${size}px rgba(${hexToRgb(color)}, ${alpha})` };
}

/** Neon text glow (text-shadow on web). */
export function textGlow(color: string, size = 10, alpha = 0.65): TextStyle {
  if (Platform.OS !== 'web') return {};
  return { textShadow: `0 0 ${size}px rgba(${hexToRgb(color)}, ${alpha})` } as unknown as TextStyle;
}

/** Small uppercase neon label style. */
export const label: TextStyle = {
  fontFamily: F.display,
  fontSize: 11,
  fontWeight: '600',
  letterSpacing: 1.6,
  textTransform: 'uppercase',
  color: C.textDim,
};
