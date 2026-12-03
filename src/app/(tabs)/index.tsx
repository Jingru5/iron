import { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { Card, SectionLabel } from '@/components/Card';
import { NeonButton } from '@/components/NeonButton';
import { ProgressBar } from '@/components/ProgressBar';
import { SkipSheet } from '@/components/SkipSheet';
import { fmtLong, parseKey, timeAgo, today as todayKey } from '@/lib/date';
import { getPlanDay, nextDayNumber, weekTag } from '@/lib/plan';
import { todayState } from '@/lib/queue';
import { useStore } from '@/lib/store';
import { useActiveSchedule } from '@/lib/useSchedule';
import { C, F, glow, textGlow } from '@/lib/theme';
import { deltaDays, weightEntries } from '@/lib/weightStats';

export default function TodayScreen() {
  const events = useStore((s) => s.events);
  const weights = useStore((s) => s.weights);
  const outbox = useStore((s) => s.outbox);
  const meta = useStore((s) => s.meta);
  const logEvent = useStore((s) => s.logEvent);
  const clearEvent = useStore((s) => s.clearEvent);
  const schedule = useActiveSchedule();
  const planLength = schedule.days.length;

  const [skipOpen, setSkipOpen] = useState(false);

  const t = todayKey();
  const { day } = useMemo(() => todayState(events, planLength), [events, planLength]);
  const plan = getPlanDay(schedule, day?.planDay ?? 1);
  const status = day?.status ?? 'pending';

  const nextNum = nextDayNumber(plan.day, planLength);
  const nextPlan = getPlanDay(schedule, nextNum);

  const pending = status === 'pending';
  const isDone = status === 'done';
  const isSkipped = status === 'skip_carry' || status === 'skip_drop';
  const isReset = status === 'reset';

  const carriedDays =
    day?.carriedFrom && pending
      ? Math.max(1, Math.round((parseKey(t).getTime() - parseKey(day.carriedFrom).getTime()) / 86400000))
      : 0;

  const accent = plan.recovery ? C.cyan : plan.peak ? C.pink : C.green;

  const pendingOps = Object.keys(outbox).length;
  const syncText = meta.syncing
    ? 'SYNCING…'
    : meta.lastError
      ? 'SYNC ERROR'
      : pendingOps > 0
        ? `${pendingOps} PENDING`
        : meta.lastSync
          ? `SYNCED ${timeAgo(meta.lastSync).toUpperCase()}`
          : 'LOCAL';
  const syncColor = meta.syncing
    ? C.cyan
    : meta.lastError
      ? C.pink
      : pendingOps > 0
        ? C.cyan
        : meta.lastSync
          ? C.green
          : C.textFaint;

  const weightPts = useMemo(() => weightEntries(weights), [weights]);
  const latestW = weightPts[weightPts.length - 1];
  const d7 = deltaDays(weightPts, 7);

  return (
    <SafeAreaView edges={['top']} style={styles.safe}>
      <ScrollView contentContainerStyle={styles.scroll}>
        <View style={styles.header}>
          <Text style={[styles.wordmark, { color: C.green }, textGlow(C.green, 16, 0.7)]}>IRON</Text>
          <View style={styles.syncBox}>
            <View style={[styles.syncDot, { backgroundColor: syncColor }, glow(syncColor, 8, 0.7)]} />
            <Text style={styles.syncText}>{syncText}</Text>
          </View>
        </View>

        <View>
          <Text style={styles.date}>{fmtLong(t)}</Text>
          <View style={styles.progressHead}>
            <SectionLabel style={{ color: accent }}>
              DAY {String(plan.day).padStart(2, '0')} / {planLength}
            </SectionLabel>
            <SectionLabel>
              {weekTag(plan).toUpperCase()} · WEEK {plan.week}
            </SectionLabel>
          </View>
          <ProgressBar value={plan.day / planLength} color={accent} />
        </View>

        <Card style={styles.workoutCard} border={pending ? C.borderStrong : undefined}>
          {pending && day?.carriedFrom ? (
            <View style={styles.carriedBanner}>
              <Text style={styles.carriedText}>
                ⟲ CARRIED OVER{carriedDays > 1 ? ` · ${carriedDays} DAYS` : ''}
              </Text>
              <Text style={styles.carriedSub}>
                From {fmtLong(day.carriedFrom)} — this workout is still in your queue.
              </Text>
            </View>
          ) : null}

          <Text style={styles.title}>{plan.title}</Text>
          <Text style={styles.meta}>
            {plan.duration}
            {plan.equipment ? ` · ${plan.equipment}` : ''}
          </Text>
          {plan.desc ? <Text style={styles.desc}>{plan.desc}</Text> : null}

          <View style={styles.divider} />

          {pending ? (
            plan.rest ? (
              <View style={styles.btnRow}>
                <NeonButton
                  label="Done"
                  sub="rested or Dynamix"
                  onPress={() => logEvent(t, 'done')}
                  style={{ flex: 1.6 }}
                />
                <NeonButton label="Skip" variant="dark" onPress={() => logEvent(t, 'skip_drop')} style={{ flex: 1 }} />
              </View>
            ) : (
              <View style={styles.btnRow}>
                <NeonButton label="Done" onPress={() => logEvent(t, 'done')} style={{ flex: 1.6 }} />
                <NeonButton label="Skip" variant="dark" onPress={() => setSkipOpen(true)} style={{ flex: 1 }} />
              </View>
            )
          ) : (
            <View>
              <View style={styles.loggedRow}>
                <Text
                  style={[
                    styles.bigStatus,
                    isDone && { color: C.green },
                    isSkipped && { color: C.pink },
                    isReset && { color: C.cyan },
                    isDone && textGlow(C.green, 14, 0.6),
                    isSkipped && textGlow(C.pink, 14, 0.6),
                    isReset && textGlow(C.cyan, 14, 0.6),
                  ]}
                >
                  {isDone
                    ? '✓ COMPLETE'
                    : status === 'skip_carry'
                      ? '⟲ SKIPPED · CARRIED'
                      : status === 'skip_drop'
                        ? '✕ SKIPPED · DROPPED'
                        : '⟲ PLAN RESTARTED'}
                </Text>
                <Pressable onPress={() => clearEvent(t)} hitSlop={12}>
                  <Text style={styles.undo}>Undo</Text>
                </Pressable>
              </View>

              {isReset ? <Text style={styles.loggedSub}>Day 1 starts tomorrow.</Text> : null}

              {status === 'skip_carry' ? (
                <Pressable onPress={() => logEvent(t, 'skip_drop')} hitSlop={8} style={{ marginTop: 12 }}>
                  <Text style={styles.shortcut}>
                    Changed your mind? Drop it instead → tomorrow is Day {nextNum}.
                  </Text>
                </Pressable>
              ) : null}
            </View>
          )}
        </Card>

        {!pending ? (
          <Card style={styles.nextCard}>
            <SectionLabel>NEXT UP</SectionLabel>
            <Text style={styles.nextTitle}>
              Day {nextNum} — {nextPlan.title}
            </Text>
            <Text style={styles.nextSub}>
              {weekTag(nextPlan)} · Week {nextPlan.week}
            </Text>
          </Card>
        ) : null}

        <Card style={styles.weightCard}>
          <View style={{ flex: 1 }}>
            <SectionLabel>BODYWEIGHT</SectionLabel>
            {latestW ? (
              <Text style={[styles.weightBig, { color: C.cyan }, textGlow(C.cyan, 12, 0.5)]}>
                {latestW.kg.toFixed(1)}
                <Text style={styles.weightUnit}> kg</Text>
              </Text>
            ) : (
              <Text style={styles.weightNone}>No weigh-ins yet</Text>
            )}
            {d7 !== null ? (
              <Text style={styles.weightSub}>
                {d7 >= 0 ? '▲' : '▼'} {Math.abs(d7).toFixed(1)} kg · last 7 days
              </Text>
            ) : null}
          </View>
          <NeonButton label="Log" variant="ghost" onPress={() => router.push('/weight')} style={styles.weightBtn} />
        </Card>
      </ScrollView>

      <SkipSheet
        visible={skipOpen}
        onClose={() => setSkipOpen(false)}
        onCarry={() => {
          logEvent(t, 'skip_carry');
          setSkipOpen(false);
        }}
        onDrop={() => {
          logEvent(t, 'skip_drop');
          setSkipOpen(false);
        }}
        workoutTitle={plan.title}
        nextNumber={nextNum}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: C.bg },
  scroll: { padding: 20, gap: 16, paddingBottom: 40 },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  wordmark: { fontFamily: F.display, fontSize: 22, fontWeight: '700', letterSpacing: 6 },
  syncBox: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  syncDot: { width: 7, height: 7, borderRadius: 4 },
  syncText: { fontFamily: F.display, fontSize: 10, fontWeight: '600', letterSpacing: 1.2, color: C.textDim },
  date: { fontFamily: F.display, fontSize: 15, fontWeight: '600', color: C.textDim, marginBottom: 12, letterSpacing: 0.3 },
  progressHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 },
  workoutCard: { gap: 0 },
  carriedBanner: {
    backgroundColor: C.pinkFaint,
    borderColor: C.pinkSoft,
    borderWidth: 1,
    borderRadius: 12,
    padding: 12,
    marginBottom: 16,
  },
  carriedText: { fontFamily: F.display, fontSize: 12, fontWeight: '700', letterSpacing: 1.4, color: C.pink },
  carriedSub: { fontSize: 12, color: C.textDim, marginTop: 3, lineHeight: 17 },
  title: { fontFamily: F.display, fontSize: 28, fontWeight: '700', color: C.text, letterSpacing: 0.2, lineHeight: 34 },
  meta: { fontSize: 12.5, color: C.textDim, marginTop: 6 },
  desc: { fontSize: 13.5, color: C.textFaint, marginTop: 8, lineHeight: 19 },
  divider: { height: 1, backgroundColor: C.border, marginVertical: 16 },
  btnRow: { flexDirection: 'row', gap: 10 },
  loggedRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  bigStatus: { fontFamily: F.display, fontSize: 18, fontWeight: '700', letterSpacing: 2 },
  undo: { fontFamily: F.display, fontSize: 12, fontWeight: '600', letterSpacing: 1.2, color: C.textDim, textDecorationLine: 'underline' },
  loggedSub: { fontSize: 12.5, color: C.textDim, marginTop: 8 },
  shortcut: { fontSize: 12.5, color: C.pink, textDecorationLine: 'underline', lineHeight: 18 },
  nextCard: { gap: 4 },
  nextTitle: { fontFamily: F.display, fontSize: 16, fontWeight: '700', color: C.text, marginTop: 6 },
  nextSub: { fontSize: 12, color: C.textFaint },
  weightCard: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  weightBig: { fontFamily: F.display, fontSize: 30, fontWeight: '700', marginTop: 4 },
  weightUnit: { fontSize: 15, fontWeight: '600', color: C.textDim },
  weightNone: { fontSize: 14, color: C.textFaint, marginTop: 6 },
  weightSub: { fontSize: 12, color: C.textDim, marginTop: 2 },
  weightBtn: { paddingVertical: 10, paddingHorizontal: 18 },
});
