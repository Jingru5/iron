import Svg, { Circle, Line, Path, Rect } from 'react-native-svg';

export type TabName = 'today' | 'calendar' | 'plan' | 'weight' | 'history' | 'settings';

const S = 22;

export function TabIcon({ name, color }: { name: TabName; color: string }) {
  const common = {
    stroke: color,
    strokeWidth: 1.7,
    fill: 'none',
    strokeLinecap: 'round' as const,
    strokeLinejoin: 'round' as const,
  };

  if (name === 'today') {
    // Barbell
    return (
      <Svg width={S} height={S} viewBox="0 0 24 24">
        <Line x1="2.6" y1="12" x2="21.4" y2="12" {...common} />
        <Line x1="6.4" y1="7.6" x2="6.4" y2="16.4" strokeWidth={2.4} stroke={color} strokeLinecap="round" />
        <Line x1="17.6" y1="7.6" x2="17.6" y2="16.4" strokeWidth={2.4} stroke={color} strokeLinecap="round" />
        <Line x1="9.9" y1="9.6" x2="9.9" y2="14.4" strokeWidth={1.9} stroke={color} strokeLinecap="round" />
        <Line x1="14.1" y1="9.6" x2="14.1" y2="14.4" strokeWidth={1.9} stroke={color} strokeLinecap="round" />
      </Svg>
    );
  }

  if (name === 'calendar') {
    return (
      <Svg width={S} height={S} viewBox="0 0 24 24">
        <Rect x="3" y="5" width="18" height="16" rx="3" {...common} />
        <Line x1="3" y1="10" x2="21" y2="10" {...common} />
        <Line x1="8" y1="3" x2="8" y2="6.5" {...common} />
        <Line x1="16" y1="3" x2="16" y2="6.5" {...common} />
        <Circle cx="8.6" cy="14.8" r="1.1" fill={color} stroke="none" />
        <Circle cx="12" cy="14.8" r="1.1" fill={color} stroke="none" />
        <Circle cx="15.4" cy="14.8" r="1.1" fill={color} stroke="none" />
      </Svg>
    );
  }

  if (name === 'plan') {
    // Clipboard with schedule lines
    return (
      <Svg width={S} height={S} viewBox="0 0 24 24">
        <Rect x="4" y="4" width="16" height="17" rx="3" {...common} />
        <Path d="M9 4.2V3.4a1.4 1.4 0 0 1 1.4-1.4h3.2A1.4 1.4 0 0 1 15 3.4v.8" {...common} />
        <Line x1="8" y1="9" x2="16" y2="9" {...common} />
        <Line x1="8" y1="13" x2="16" y2="13" {...common} />
        <Line x1="8" y1="17" x2="13" y2="17" {...common} />
      </Svg>
    );
  }

  if (name === 'weight') {
    // Bathroom scale
    return (
      <Svg width={S} height={S} viewBox="0 0 24 24">
        <Rect x="3" y="4" width="18" height="17" rx="4" {...common} />
        <Path d="M8 16.5a4.2 4.2 0 0 1 8 0" {...common} />
        <Line x1="12" y1="16.5" x2="10.4" y2="13.6" {...common} />
        <Circle cx="12" cy="16.5" r="0.9" fill={color} stroke="none" />
      </Svg>
    );
  }

  if (name === 'history') {
    // Stacked layers — archived phases
    return (
      <Svg width={S} height={S} viewBox="0 0 24 24">
        <Path d="M12 3.4 3.6 7.7 12 12l8.4-4.3L12 3.4z" {...common} />
        <Path d="M3.6 12.1 12 16.4l8.4-4.3" {...common} />
        <Path d="M3.6 16.4 12 20.7l8.4-4.3" {...common} />
      </Svg>
    );
  }

  // settings — sliders
  return (
    <Svg width={S} height={S} viewBox="0 0 24 24">
      <Line x1="4" y1="7" x2="20" y2="7" {...common} />
      <Circle cx="9.5" cy="7" r="2.1" fill="#000" stroke={color} strokeWidth={1.7} />
      <Line x1="4" y1="12.5" x2="20" y2="12.5" {...common} />
      <Circle cx="15" cy="12.5" r="2.1" fill="#000" stroke={color} strokeWidth={1.7} />
      <Line x1="4" y1="18" x2="20" y2="18" {...common} />
      <Circle cx="11" cy="18" r="2.1" fill="#000" stroke={color} strokeWidth={1.7} />
    </Svg>
  );
}
