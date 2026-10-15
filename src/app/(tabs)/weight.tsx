import { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Card, SectionLabel } from '@/components/Card';
import { NeonButton } from '@/components/NeonButton';
import { WeightChart } from '@/components/WeightChart';
import { addDays, fmtMed, today as todayKey } from '@/lib/date';
import { useStore } from '@/lib/store';
import { C, F, radius, textGlow } from '@/lib/theme';
import { deltaDays, deltaStart, weightEntries } from '@/lib/weightStats';

const RANGES: { key: number; label: string }[] = [
  { key: 7, label: '7D' },
  { key: 30, label: '30D' },
  { key: 90, label: '90D' },
  { key: 0, label: 'ALL' },
];

export default function WeightScreen() {
  const weights = useStore((s) => s.weights);
  const setWeight = useStore((s) => s.setWeight);
  const clearWeight = useStore((s) => s.clearWeight);

  const [range, setRange] = useState(30);
  const [val, setVal] = useState('');

  const t = todayKey();
  const points = useMemo(() => weightEntries(weights), [weights]);
  const filtered = useMemo(
    () => (range === 0 ? points : points.filter((p) => p.date >= addDays(t, -(range - 1)))),
    [points, range, t]
  );

  const latest = points[points.length - 1];
  const todayEntry = weights[t] && !weights[t].deleted ? weights[t] : undefined;
  const d7 = deltaDays(points, 7);
  const dStart = deltaStart(points);

  const save = () => {
    const kg = parseFloat(val.replace(',', '.'));
    if (!Number.isFinite(kg) || kg < 20 || kg > 400) return;
    setWeight(t, Math.round(kg * 10) / 10);
    setVal('');
  };

  return (
    <SafeAreaView edges={['top']} style={styles.safe}>
      <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
        <Text style={styles.screenTitle}>WEIGHT</Text>

        <Card>
          <View style={styles.statRow}>
            <View style={{ flex: 1.3 }}>
              <SectionLabel>LATEST</SectionLabel>
              {latest ? (
                <Text style={[styles.latest, { color: C.cyan }, textGlow(C.cyan, 12, 0.5)]}>
                  {latest.kg.toFixed(1)}
                  <Text style={styles.latestUnit}> kg</Text>
                </Text>
              ) : (
                <Text style={styles.none}>—</Text>
              )}
            </View>
            <Stat label="7 days" value={d7} />
            <Stat label="Since start" value={dStart} />
          </View>
        </Card>

        <Card>
          <View style={styles.rangeRow}>
            {RANGES.map((r) => {
              const active = range === r.key;
              return (
                <Pressable
                  key={r.key}
                  onPress={() => setRange(r.key)}
                  style={[styles.rangeBtn, active && styles.rangeActive]}
                >
                  <Text style={[styles.rangeText, active && styles.rangeTextActive]}>{r.label}</Text>
                </Pressable>
              );
            })}
          </View>
          <WeightChart data={filtered} />
        </Card>

        <Card>
          <SectionLabel>Log today · {fmtMed(t)}</SectionLabel>
          {todayEntry ? (
            <Text style={styles.todayNow}>Currently {todayEntry.kg.toFixed(1)} kg — saving replaces it.</Text>
          ) : null}
          <View style={styles.inputRow}>
            <TextInput
              value={val}
              onChangeText={setVal}
              placeholder="0.0"
              placeholderTextColor={C.textFaint}
              keyboardType="decimal-pad"
              inputMode="decimal"
              onSubmitEditing={save}
              style={styles.input}
            />
            <NeonButton label={todayEntry ? 'Update' : 'Save'} onPress={save} style={styles.saveBtn} />
          </View>
        </Card>

        <Card>
          <SectionLabel>
            History · {points.length} {points.length === 1 ? 'entry' : 'entries'}
          </SectionLabel>
          {points.length === 0 ? <Text style={styles.none}>Nothing yet.</Text> : null}
          {[...points].reverse().map((p, i) => {
            const older = points[points.length - 2 - i];
            const delta = older ? p.kg - older.kg : null;
            return (
              <View key={p.date} style={[styles.histRow, i === points.length - 1 && { borderBottomWidth: 0 }]}>
                <Text style={styles.histDate}>{fmtMed(p.date)}</Text>
                <Text style={styles.histKg}>{p.kg.toFixed(1)} kg</Text>
                <Text
                  style={[
                    styles.histDelta,
                    { color: delta === null ? C.textFaint : delta <= 0 ? C.cyan : C.pink },
                  ]}
                >
                  {delta === null ? '—' : `${delta > 0 ? '+' : ''}${delta.toFixed(1)}`}
                </Text>
                <Pressable onPress={() => clearWeight(p.date)} hitSlop={12}>
                  <Text style={styles.histDel}>✕</Text>
                </Pressable>
              </View>
            );
          })}
        </Card>
      </ScrollView>
    </SafeAreaView>
  );
}

function Stat({ label: text, value }: { label: string; value: number | null }) {
  return (
    <View style={{ flex: 1 }}>
      <SectionLabel>{text}</SectionLabel>
      <Text style={[styles.statValue, { color: C.cyan }]}>
        {value === null ? '—' : `${value > 0 ? '+' : ''}${value.toFixed(1)}`}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: C.bg },
  scroll: { padding: 20, gap: 16, paddingBottom: 40 },
  screenTitle: { fontFamily: F.display, fontSize: 22, fontWeight: '700', letterSpacing: 5, color: C.text },
  statRow: { flexDirection: 'row', alignItems: 'flex-end', gap: 10 },
  latest: { fontFamily: F.display, fontSize: 32, fontWeight: '700', marginTop: 4 },
  latestUnit: { fontSize: 15, fontWeight: '600', color: C.textDim },
  statValue: { fontFamily: F.display, fontSize: 17, fontWeight: '700', marginTop: 6 },
  none: { fontSize: 13, color: C.textFaint, marginTop: 6 },
  rangeRow: { flexDirection: 'row', gap: 8, marginBottom: 14 },
  rangeBtn: {
    flex: 1,
    borderWidth: 1,
    borderColor: C.border,
    borderRadius: radius.pill,
    paddingVertical: 7,
    alignItems: 'center',
  },
  rangeActive: { backgroundColor: C.cyanFaint, borderColor: C.cyanSoft },
  rangeText: {
    fontFamily: F.display,
    fontSize: 11,
    fontWeight: '600',
    letterSpacing: 1,
    color: C.textDim,
  },
  rangeTextActive: { color: C.cyan },
  todayNow: { fontSize: 12, color: C.textDim, marginTop: 6 },
  inputRow: { flexDirection: 'row', gap: 10, marginTop: 12, alignItems: 'center' },
  input: {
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
  saveBtn: { paddingVertical: 14, paddingHorizontal: 22 },
  histRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 11,
    borderBottomWidth: 1,
    borderBottomColor: C.border,
    gap: 8,
  },
  histDate: { flex: 1.4, fontSize: 13, color: C.textDim },
  histKg: { flex: 1, fontFamily: F.display, fontSize: 14, fontWeight: '600', color: C.text, textAlign: 'right' },
  histDelta: { width: 48, fontFamily: F.display, fontSize: 12, textAlign: 'right' },
  histDel: { color: C.textFaint, fontSize: 14, paddingLeft: 8 },
});
