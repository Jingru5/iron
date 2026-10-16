import { useState } from 'react';
import { LayoutChangeEvent, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import Svg, { Circle, Defs, LinearGradient, Path, Stop } from 'react-native-svg';
import { fmtShort } from '@/lib/date';
import { C, F } from '@/lib/theme';

export interface WeightPoint {
  date: string;
  kg: number;
}

const H = 200;
const PX = 16;
const PY = 22;

export function WeightChart({ data }: { data: WeightPoint[] }) {
  const [measured, setMeasured] = useState(0);
  const { width: winW } = useWindowDimensions();

  if (data.length < 2) {
    return (
      <View style={styles.emptyBox}>
        <Text style={styles.emptyText}>Log at least two weigh-ins to see your trend.</Text>
      </View>
    );
  }

  // Draw at the measured width when we have one. Fall back to a window-derived
  // estimate (screen padding 20×2 + card padding 18×2 ≈ 76) because some load
  // paths — deep links, iOS PWA session restores — never deliver an onLayout
  // measurement, and the chart must not depend on it.
  const w = measured > 0 ? measured : Math.max(0, winW - 76);

  const values = data.map((d) => d.kg);
  let min = Math.min(...values);
  let max = Math.max(...values);
  if (min === max) {
    min -= 1;
    max += 1;
  }
  const span = max - min;
  min -= span * 0.08;
  max += span * 0.08;

  const x = (i: number) => PX + (i / (data.length - 1)) * (w - PX * 2);
  const y = (v: number) => PY + (1 - (v - min) / (max - min)) * (H - PY * 2);

  const pts = w > 0 ? data.map((d, i) => ({ x: x(i), y: y(d.kg) })) : [];
  const line = pts.map((p, i) => `${i === 0 ? 'M' : 'L'}${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ');
  const area = pts.length
    ? `${line} L${pts[pts.length - 1].x.toFixed(1)},${H - 6} L${pts[0].x.toFixed(1)},${H - 6} Z`
    : '';
  const last = pts[pts.length - 1];
  const showDots = pts.length <= 45;

  return (
    <View onLayout={(e: LayoutChangeEvent) => setMeasured(e.nativeEvent.layout.width)}>
      {w > 0 ? (
        <>
          <Text style={[styles.axisLabel, { top: 2 }]}>{max.toFixed(1)}</Text>
          <Text style={[styles.axisLabel, { top: H - 22 }]}>{min.toFixed(1)}</Text>
          <Svg width={w} height={H}>
            <Defs>
              <LinearGradient id="ironArea" x1="0" y1="0" x2="0" y2="1">
                <Stop offset="0" stopColor={C.cyan} stopOpacity="0.30" />
                <Stop offset="1" stopColor={C.cyan} stopOpacity="0" />
              </LinearGradient>
            </Defs>
            <Path d={area} fill="url(#ironArea)" />
            <Path d={line} stroke={C.cyan} strokeOpacity={0.18} strokeWidth={8} fill="none" strokeLinejoin="round" strokeLinecap="round" />
            <Path d={line} stroke={C.cyan} strokeWidth={2.4} fill="none" strokeLinejoin="round" strokeLinecap="round" />
            {showDots
              ? pts.slice(0, -1).map((p, i) => <Circle key={i} cx={p.x} cy={p.y} r={2.4} fill={C.cyan} />)
              : null}
            {last ? (
              <>
                <Circle cx={last.x} cy={last.y} r={9} fill={C.cyan} fillOpacity={0.16} />
                <Circle cx={last.x} cy={last.y} r={4.2} fill={C.cyan} />
              </>
            ) : null}
          </Svg>
          <View style={styles.footer}>
            <Text style={styles.footText}>{fmtShort(data[0].date)}</Text>
            <Text style={styles.footText}>{fmtShort(data[data.length - 1].date)}</Text>
          </View>
        </>
      ) : (
        <View style={{ height: H }} />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  emptyBox: {
    height: H,
    borderWidth: 1,
    borderColor: C.border,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
  },
  emptyText: {
    color: C.textFaint,
    fontSize: 13,
    textAlign: 'center',
    lineHeight: 19,
  },
  axisLabel: {
    position: 'absolute',
    left: 0,
    fontFamily: F.display,
    fontSize: 10,
    color: C.textFaint,
    letterSpacing: 0.5,
  },
  footer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingHorizontal: 2,
    marginTop: 4,
  },
  footText: {
    fontFamily: F.display,
    fontSize: 10,
    color: C.textFaint,
    letterSpacing: 0.5,
  },
});
