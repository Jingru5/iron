import { useMemo } from 'react';
import { ScrollView, StyleSheet, Text } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Card, SectionLabel } from '@/components/Card';
import { NeonButton } from '@/components/NeonButton';
import { useAuth } from '@/lib/auth';
import { timeAgo } from '@/lib/date';
import { getPlanDay, weekTag } from '@/lib/plan';
import { todayState } from '@/lib/queue';
import { supabaseConfigured } from '@/lib/supabase';
import { syncNow } from '@/lib/sync';
import { useStore } from '@/lib/store';
import { useActiveSchedule } from '@/lib/useSchedule';
import { C, F } from '@/lib/theme';

export default function SettingsScreen() {
  const events = useStore((s) => s.events);
  const outbox = useStore((s) => s.outbox);
  const meta = useStore((s) => s.meta);
  const { session, signOut } = useAuth();
  const schedule = useActiveSchedule();
  const planLength = schedule.days.length;

  const { day } = useMemo(() => todayState(events, planLength), [events, planLength]);
  const currentDay = day?.planDay ?? 1;
  const currentPlan = getPlanDay(schedule, currentDay);

  const pendingOps = Object.keys(outbox).length;
  const syncLine = meta.syncing
    ? 'Syncing…'
    : meta.lastError
      ? `Error: ${meta.lastError}`
      : meta.lastSync
        ? `Synced ${timeAgo(meta.lastSync)}`
        : 'Not synced yet';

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

        {/* Plan shortcut */}
        <Card>
          <SectionLabel color={C.green}>Plan</SectionLabel>
          <Text style={styles.planLine}>{schedule.name}</Text>
          <Text style={styles.planSub}>
            Day {currentDay} of {planLength} · Week {currentPlan.week} · {weekTag(currentPlan)}
          </Text>
          <Text style={styles.planSub}>Today: {currentPlan.title}</Text>
          <Text style={styles.note}>
            Open the Plan tab to choose Classic, Lean, Mass, Doubles, or a custom schedule,
            edit day-by-day workouts, and complete or restart the current program.
          </Text>
        </Card>

        {/* About */}
        <Card>
          <SectionLabel>Install on iPhone</SectionLabel>
          <Text style={styles.aboutText}>
            Open this site in Safari → Share → “Add to Home Screen”. It will run full-screen like
            an app and work offline.
          </Text>
          <Text style={styles.aboutText}>
            IRON v1.1.0 · P90X3 Classic, Lean, Mass &amp; Doubles tracker · single user · data
            syncs to your private Supabase project.
          </Text>
        </Card>
      </ScrollView>
    </SafeAreaView>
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
  aboutText: { fontSize: 12.5, color: C.textDim, lineHeight: 19, marginTop: 8 },
});
