import { useEffect, useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Card, SectionLabel } from '@/components/Card';
import { NeonButton } from '@/components/NeonButton';
import { useAuth } from '@/lib/auth';
import { timeAgo, today as todayKey } from '@/lib/date';
import { PLAN_DAYS, weekTag } from '@/lib/plan';
import { todayState } from '@/lib/queue';
import { supabaseConfigured } from '@/lib/supabase';
import { syncNow } from '@/lib/sync';
import { useStore } from '@/lib/store';
import { C, F } from '@/lib/theme';

export default function SettingsScreen() {
  const events = useStore((s) => s.events);
  const outbox = useStore((s) => s.outbox);
  const meta = useStore((s) => s.meta);
  const logEvent = useStore((s) => s.logEvent);
  const startNewPhase = useStore((s) => s.startNewPhase);
  const { session, signOut } = useAuth();

  const t = todayKey();
  const { day } = useMemo(() => todayState(events), [events]);
  const currentDay = day?.planDay ?? 1;
  const currentPlan = PLAN_DAYS[currentDay - 1];
  const hasLogs = Object.values(events).some((e) => !e.deleted);

  // null = follow the current week (default); a number = user's explicit pick.
  const [openWeek, setOpenWeek] = useState<number | null>(null);
  const [openDay, setOpenDay] = useState<number | null>(null);
  const activeWeek = openWeek ?? currentPlan.week;

  const pendingOps = Object.keys(outbox).length;
  const syncLine = meta.syncing
    ? 'Syncing…'
    : meta.lastError
      ? `Error: ${meta.lastError}`
      : meta.lastSync
        ? `Synced ${timeAgo(meta.lastSync)}`
        : 'Not synced yet';

  const weeks = Array.from({ length: 13 }, (_, i) => i + 1);

  return (
    <SafeAreaView edges={['top']} style={styles.safe}>
      <ScrollView contentContainerStyle={styles.scroll}>
        <Text style={styles.screenTitle}>SETTINGS</Text>

        {/* Sync */}
        <Card>
          <SectionLabel color={C.cyan}>Cloud sync</SectionLabel>
          <Text
            style={[
              styles.syncLine,
              meta.lastError ? { color: C.pink } : meta.syncing ? { color: C.cyan } : null,
            ]}
          >
            {syncLine}
          </Text>
          <Text style={styles.pendingLine}>
            {pendingOps > 0 ? `${pendingOps} change${pendingOps === 1 ? '' : 's'} waiting to upload` : 'All changes saved'}
          </Text>
          {!supabaseConfigured ? (
            <Text style={styles.warn}>
              Supabase keys are missing — running local-only. Add EXPO_PUBLIC_SUPABASE_URL and
              EXPO_PUBLIC_SUPABASE_ANON_KEY and rebuild.
            </Text>
          ) : null}
          <NeonButton
            label="Force sync"
            variant="ghost"
            onPress={() => void syncNow()}
            style={{ marginTop: 14 }}
          />
        </Card>

        {/* Account */}
        {session ? (
          <Card>
            <SectionLabel color={C.cyan}>Account</SectionLabel>
            <Text style={styles.planLine}>{session.user.email}</Text>
            <Text style={styles.planSub}>
              Signed in · this device stays signed in after the first login.
            </Text>
            <NeonButton
              label="Sign out"
              variant="ghost"
              onPress={() => void signOut()}
              style={{ marginTop: 14 }}
            />
            <Text style={styles.note}>
              Local data stays on this device. Sign back in with the same account to resume cloud
              sync.
            </Text>
          </Card>
        ) : null}

        {/* Plan status */}
        <Card>
          <SectionLabel color={C.green}>Plan</SectionLabel>
          <Text style={styles.planLine}>
            Day {currentDay} of {PLAN_DAYS.length} · Week {currentPlan.week} · {weekTag(currentPlan)}
          </Text>
          <Text style={styles.planSub}>
            Today: {currentPlan.title}
          </Text>
          <View style={{ marginTop: 14 }}>
            <ConfirmButton
              label="Restart from Day 1"
              confirmLabel="Tap again to restart"
              onConfirm={() => logEvent(t, 'reset')}
            />
          </View>
          <Text style={styles.note}>
            Restarting marks today as “plan restarted” (replacing today’s log) — Day 1 begins
            tomorrow.
          </Text>
        </Card>

        {/* Full schedule browser */}
        <Card>
          <SectionLabel>Schedule · 13 weeks</SectionLabel>
          {weeks.map((w) => {
            const weekDays = PLAN_DAYS.filter((d) => d.week === w);
            const tag = weekTag(weekDays[0]);
            const isOpen = activeWeek === w;
            const containsCurrent = weekDays.some((d) => d.day === currentDay);
            return (
              <View key={w}>
                <Pressable
                  onPress={() => setOpenWeek(isOpen ? -1 : w)}
                  style={styles.weekRow}
                >
                  <Text style={[styles.weekTitle, containsCurrent && { color: C.green }]}>
                    WEEK {w}
                  </Text>
                  <Text style={styles.weekTag}>{tag}</Text>
                  <Text style={styles.chev}>{isOpen ? '▾' : '▸'}</Text>
                </Pressable>
                {isOpen
                  ? weekDays.map((d) => {
                      const isCurrent = d.day === currentDay;
                      const dayOpen = openDay === d.day;
                      return (
                        <View key={d.day}>
                          <Pressable
                            onPress={() => setOpenDay(dayOpen ? null : d.day)}
                            style={styles.dayRow}
                          >
                            <Text
                              style={[
                                styles.dayNum,
                                isCurrent && { color: C.green },
                              ]}
                            >
                              {String(d.day).padStart(2, '0')}
                            </Text>
                            <Text
                              style={[styles.dayTitle, isCurrent && { color: C.green }]}
                              numberOfLines={1}
                            >
                              {d.title}
                              {isCurrent ? '  ●' : ''}
                            </Text>
                          </Pressable>
                          {dayOpen ? (
                            <Text style={styles.dayDetail}>
                              {d.duration}
                              {d.equipment ? ` · ${d.equipment}` : ''}
                              {d.desc ? `\n${d.desc}` : ''}
                              {d.rest ? '\nRest day — “Done” means rested or Dynamix.' : ''}
                            </Text>
                          ) : null}
                        </View>
                      );
                    })
                  : null}
              </View>
            );
          })}
        </Card>

        {/* Data */}
        <Card>
          <SectionLabel color={C.pink}>New phase</SectionLabel>
          <View style={{ marginTop: 12 }}>
            <ConfirmButton
              label="Start new phase"
              confirmLabel="Tap again to archive & reset"
              disabled={!hasLogs}
              onConfirm={() => {
                startNewPhase();
                void syncNow();
              }}
            />
          </View>
          <Text style={styles.note}>
            Archives this run into History — start/end dates, weights, longest streak and
            completion — then clears your workout log so Day 1 starts fresh. Weigh-ins are kept.
            There is no undo.
          </Text>
          {!hasLogs ? (
            <Text style={styles.note}>Nothing to archive yet — log a workout first.</Text>
          ) : null}
        </Card>

        {/* About */}
        <Card>
          <SectionLabel>Install on iPhone</SectionLabel>
          <Text style={styles.aboutText}>
            Open this site in Safari → Share → “Add to Home Screen”. It will run full-screen like
            an app and work offline.
          </Text>
          <Text style={styles.aboutText}>
            IRON v1.0.0 · P90X3 Classic tracker · single user · data syncs to your private
            Supabase project.
          </Text>
        </Card>
      </ScrollView>
    </SafeAreaView>
  );
}

/** Two-tap confirm button (auto-disarms after 3s). */
function ConfirmButton({
  label,
  confirmLabel,
  onConfirm,
  disabled,
}: {
  label: string;
  confirmLabel: string;
  onConfirm: () => void;
  disabled?: boolean;
}) {
  const [armed, setArmed] = useState(false);

  useEffect(() => {
    if (!armed) return;
    const id = setTimeout(() => setArmed(false), 3000);
    return () => clearTimeout(id);
  }, [armed]);

  return (
    <NeonButton
      label={armed ? confirmLabel : label}
      variant={armed ? 'pink' : 'ghost'}
      disabled={disabled}
      onPress={() => {
        if (armed) {
          setArmed(false);
          onConfirm();
        } else {
          setArmed(true);
        }
      }}
    />
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: C.bg },
  scroll: { padding: 20, gap: 16, paddingBottom: 40 },
  screenTitle: { fontFamily: F.display, fontSize: 22, fontWeight: '700', letterSpacing: 5, color: C.text },
  syncLine: { fontFamily: F.display, fontSize: 15, fontWeight: '600', color: C.text, marginTop: 8 },
  pendingLine: { fontSize: 12.5, color: C.textDim, marginTop: 3 },
  warn: { fontSize: 12, color: C.pink, marginTop: 10, lineHeight: 17 },
  planLine: { fontFamily: F.display, fontSize: 15, fontWeight: '600', color: C.text, marginTop: 8 },
  planSub: { fontSize: 12.5, color: C.textDim, marginTop: 3 },
  note: { fontSize: 11.5, color: C.textFaint, marginTop: 10, lineHeight: 16 },
  weekRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: C.border,
    gap: 10,
  },
  weekTitle: {
    fontFamily: F.display,
    fontSize: 12,
    fontWeight: '700',
    letterSpacing: 1.4,
    color: C.text,
    width: 64,
  },
  weekTag: { flex: 1, fontSize: 12, color: C.textDim },
  chev: { color: C.textFaint, fontSize: 13 },
  dayRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: 9, gap: 10 },
  dayNum: {
    fontFamily: F.display,
    fontSize: 12,
    fontWeight: '600',
    color: C.textFaint,
    width: 26,
  },
  dayTitle: { flex: 1, fontSize: 13, color: C.textDim },
  dayDetail: {
    fontSize: 11.5,
    color: C.textFaint,
    lineHeight: 17,
    paddingLeft: 36,
    paddingBottom: 10,
  },
  aboutText: { fontSize: 12.5, color: C.textDim, lineHeight: 19, marginTop: 8 },
});
