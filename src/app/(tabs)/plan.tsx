import { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Card, SectionLabel } from '@/components/Card';
import { ConfirmButton } from '@/components/ConfirmButton';
import { NeonButton } from '@/components/NeonButton';
import { ProgressBar } from '@/components/ProgressBar';
import { ScheduleDaySheet } from '@/components/ScheduleDaySheet';
import { Sheet } from '@/components/Sheet';
import { getPlanDay, weekTag } from '@/lib/plan';
import { todayState } from '@/lib/queue';
import { useStore } from '@/lib/store';
import { useActiveSchedule, useSchedules } from '@/lib/useSchedule';
import type { PlanDay } from '@/lib/types';
import { C, F, radius, textGlow } from '@/lib/theme';

const BLOCKS = [1, 2, 3];
const WEEKS = Array.from({ length: 13 }, (_, i) => i + 1);

export default function PlanScreen() {
  const events = useStore((s) => s.events);
  const selectSchedule = useStore((s) => s.selectSchedule);
  const startNewPhase = useStore((s) => s.startNewPhase);
  const deleteSchedule = useStore((s) => s.deleteSchedule);
  const logEvent = useStore((s) => s.logEvent);
  const schedule = useActiveSchedule();
  const schedules = useSchedules();
  const planLength = schedule.days.length;

  const { t, day, derivation } = useMemo(() => todayState(events, planLength), [events, planLength]);
  const currentDay = day?.planDay ?? 1;
  const currentPlan = getPlanDay(schedule, currentDay);
  const hasLogs = useMemo(
    () => Object.values(events).some((e) => !e.deleted && e.status !== 'reset'),
    [events]
  );

  const donePlanDays = useMemo(() => {
    const done = new Set<number>();
    for (const d of derivation.days.values()) {
      if (d.status === 'done') done.add(d.planDay);
    }
    return done;
  }, [derivation]);
  const allDone = donePlanDays.size >= planLength;

  const [pickerOpen, setPickerOpen] = useState(false);
  const [pendingId, setPendingId] = useState<string | null>(null);
  const [deleteId, setDeleteId] = useState<string | null>(null);
  const [openWeek, setOpenWeek] = useState<number | null>(null);
  const [editing, setEditing] = useState<PlanDay | null>(null);
  const [banner, setBanner] = useState<string | null>(null);

  const activeWeek = openWeek === -1 ? null : (openWeek ?? currentPlan.week);
  const accent = currentPlan.recovery ? C.cyan : currentPlan.peak ? C.pink : C.green;

  const pickSchedule = (id: string) => {
    setDeleteId(null);
    if (id === schedule.id) {
      setPickerOpen(false);
      setPendingId(null);
      return;
    }
    if (!hasLogs) {
      selectSchedule(id);
      setPickerOpen(false);
      setPendingId(null);
      setBanner(`Active schedule: ${schedules.find((s) => s.id === id)?.name ?? 'selected'}.`);
      return;
    }
    setPendingId(id);
  };

  const startPending = () => {
    const target = schedules.find((s) => s.id === pendingId);
    if (!target) return;
    startNewPhase(target.id);
    setPickerOpen(false);
    setPendingId(null);
    setDeleteId(null);
    setBanner(`Started ${target.name}.`);
  };

  const completeProgram = () => {
    const wasComplete = allDone;
    const archived = startNewPhase();
    setBanner(
      archived
        ? wasComplete
          ? 'Program archived as complete.'
          : 'Program archived as incomplete.'
        : 'Nothing to archive yet — log a workout first.'
    );
  };

  return (
    <SafeAreaView edges={['top']} style={styles.safe}>
      <ScrollView contentContainerStyle={styles.scroll}>
        <View style={styles.headerRow}>
          <View>
            <Text style={styles.screenTitle}>PLAN</Text>
            <Text style={styles.sub}>Schedule management</Text>
          </View>
          {hasLogs ? (
            <View style={styles.livePill}>
              <Text style={styles.liveText}>IN PROGRESS</Text>
            </View>
          ) : null}
        </View>

        {banner ? <Text style={styles.banner}>{banner}</Text> : null}

        {/* Current program */}
        <Card border={hasLogs ? C.borderStrong : undefined}>
          <View style={styles.nameRow}>
            <View style={{ flex: 1 }}>
              <SectionLabel color={accent}>CURRENT PROGRAM</SectionLabel>
              <Text style={[styles.scheduleName, { color: C.text }, textGlow(accent, 10, 0.35)]}>
                {schedule.name}
              </Text>
              <Text style={styles.scheduleDesc}>{schedule.description}</Text>
            </View>
            {!schedule.builtin ? (
              <View style={styles.customPill}>
                <Text style={styles.customPillText}>CUSTOM</Text>
              </View>
            ) : null}
          </View>

          <View style={styles.progressHead}>
            <SectionLabel style={{ color: accent }}>
              DAY {String(currentDay).padStart(2, '0')} / {planLength}
            </SectionLabel>
            <SectionLabel>
              {weekTag(currentPlan).toUpperCase()} · WEEK {currentPlan.week}
            </SectionLabel>
          </View>
          <ProgressBar value={currentDay / planLength} color={accent} />
          <Text style={styles.todayLine}>Today: {currentPlan.title}</Text>
          <Text style={styles.doneLine}>
            {donePlanDays.size} of {planLength} workouts marked done
            {allDone ? ' · program complete' : ''}
          </Text>

          <View style={styles.actions}>
            <NeonButton
              label="Change schedule"
              variant="ghost"
              onPress={() => {
                setPendingId(null);
                setDeleteId(null);
                setPickerOpen(true);
              }}
              style={{ flex: 1 }}
            />
          </View>
          <View style={{ marginTop: 12 }}>
            <ConfirmButton
              label="Complete program"
              confirmLabel="Tap again to complete"
              disabled={!hasLogs}
              onConfirm={completeProgram}
            />
          </View>
          <Text style={styles.note}>
            {allDone
              ? 'All workouts are done. Completing archives this run in History as COMPLETE and clears the workout log.'
              : 'Completing archives this run in History (INCOMPLETE unless every workout was done) and clears the workout log. Weigh-ins are kept.'}
          </Text>
        </Card>

        {/* Queue controls */}
        <Card>
          <SectionLabel color={C.cyan}>Queue</SectionLabel>
          <Text style={styles.note}>
            Restarting marks today as “plan restarted” and puts Day 1 back at the front of the queue
            tomorrow. Use this to redo the current schedule without archiving it.
          </Text>
          <View style={{ marginTop: 14 }}>
            <ConfirmButton
              label="Restart from Day 1"
              confirmLabel="Tap again to restart"
              disabled={!hasLogs}
              onConfirm={() => {
                logEvent(t, 'reset');
                setBanner('Queue restarted — Day 1 begins tomorrow.');
              }}
            />
          </View>
        </Card>

        {/* Schedule browser, block by block */}
        {BLOCKS.map((block) => {
          const blockDays = schedule.days.filter((d) => d.block === block);
          const blockDone = blockDays.filter((d) => donePlanDays.has(d.day)).length;
          const blockWeeks = WEEKS.filter((w) =>
            schedule.days.some((d) => d.week === w && d.block === block)
          );
          return (
            <Card key={block}>
              <View style={styles.blockHead}>
                <View style={{ flex: 1 }}>
                  <SectionLabel color={C.green}>BLOCK {block}</SectionLabel>
                  <Text style={styles.blockSub}>
                    Weeks {blockWeeks[0]}–{blockWeeks[blockWeeks.length - 1]} · {blockDone}/
                    {blockDays.length} done
                  </Text>
                </View>
              </View>

              {blockWeeks.map((w) => {
                const weekDays = schedule.days.filter((d) => d.week === w);
                const weekDone = weekDays.filter((d) => donePlanDays.has(d.day)).length;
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
                      <Text style={styles.weekTag}>
                        {tag} · {weekDone}/{weekDays.length}
                      </Text>
                      <Text style={styles.chev}>{isOpen ? '▾' : '▸'}</Text>
                    </Pressable>

                    {isOpen
                      ? weekDays.map((d) => {
                          const isCurrent = d.day === currentDay;
                          const isDone = donePlanDays.has(d.day);
                          return (
                            <Pressable
                              key={d.day}
                              onPress={() => setEditing(d)}
                              style={styles.dayRow}
                            >
                              <Text style={[styles.dayNum, isCurrent && { color: C.green }]}>
                                {String(d.day).padStart(2, '0')}
                              </Text>
                              <Text
                                style={[styles.dayTitle, isCurrent && { color: C.green }]}
                                numberOfLines={1}
                              >
                                {d.title}
                                {isCurrent ? '  ●' : ''}
                              </Text>
                              {isDone ? <Text style={styles.doneMark}>✓</Text> : null}
                              <Text style={styles.editMark}>EDIT</Text>
                            </Pressable>
                          );
                        })
                      : null}
                  </View>
                );
              })}
            </Card>
          );
        })}

        <Text style={styles.hint}>
          Tap any day to change its workout. Built-in schedules stay pristine — your first edit
          saves a custom copy and switches the current program to it.
        </Text>
      </ScrollView>

      {/* Schedule picker */}
      <Sheet
        visible={pickerOpen}
        onClose={() => {
          setPickerOpen(false);
          setPendingId(null);
          setDeleteId(null);
        }}
      >
        <Text style={styles.sheetTitle}>Choose schedule</Text>
        <Text style={styles.sheetSub}>
          Pick the program for your next phase. Presets are read-only until you customize a day.
        </Text>

        {schedules.map((s) => {
          const active = s.id === schedule.id;
          const pending = pendingId === s.id;
          const deletable = !s.builtin && !active;
          return (
            <View key={s.id}>
              <View style={[styles.scheduleRow, active && styles.scheduleRowActive]}>
                <Pressable onPress={() => pickSchedule(s.id)} style={styles.scheduleMain}>
                  <View style={{ flex: 1 }}>
                    <Text style={[styles.scheduleRowName, active && { color: C.green }]}>
                      {s.name}
                    </Text>
                    <Text style={styles.scheduleRowSub}>
                      {s.days.length} days · {s.builtin ? 'Built-in' : 'Custom'}
                    </Text>
                  </View>
                  {active ? (
                    <Text style={styles.activeTag}>ACTIVE</Text>
                  ) : (
                    <Text style={styles.chev}>›</Text>
                  )}
                </Pressable>
                {deletable ? (
                  <Pressable
                    onPress={() => {
                      setPendingId(null);
                      setDeleteId(deleteId === s.id ? null : s.id);
                    }}
                    hitSlop={8}
                  >
                    <Text style={styles.deleteLink}>
                      {deleteId === s.id ? 'CANCEL' : 'DELETE'}
                    </Text>
                  </Pressable>
                ) : null}
              </View>

              {pending ? (
                <View style={styles.confirmBox}>
                  <Text style={styles.confirmText}>
                    Starting {s.name} archives your current run ({donePlanDays.size} of{' '}
                    {planLength} done) as {allDone ? 'complete' : 'incomplete'} and clears the
                    workout log. Weigh-ins are kept.
                  </Text>
                  <View style={styles.confirmActions}>
                    <NeonButton
                      label="Cancel"
                      variant="ghost"
                      onPress={() => setPendingId(null)}
                      style={{ flex: 1 }}
                    />
                    <NeonButton label="Start" onPress={startPending} style={{ flex: 1 }} />
                  </View>
                </View>
              ) : null}

              {deleteId === s.id ? (
                <View style={styles.confirmBox}>
                  <Text style={styles.confirmText}>
                    Delete “{s.name}”? This removes the saved copy from this device and your other
                    synced devices. The current program is not affected.
                  </Text>
                  <View style={styles.confirmActions}>
                    <NeonButton
                      label="Keep"
                      variant="ghost"
                      onPress={() => setDeleteId(null)}
                      style={{ flex: 1 }}
                    />
                    <NeonButton
                      label="Delete"
                      variant="pink"
                      onPress={() => {
                        const removed = deleteSchedule(s.id);
                        setDeleteId(null);
                        setBanner(
                          removed
                            ? `Deleted ${s.name}.`
                            : 'Switch to another schedule before deleting this one.'
                        );
                      }}
                      style={{ flex: 1 }}
                    />
                  </View>
                </View>
              ) : null}
            </View>
          );
        })}
      </Sheet>

      <ScheduleDaySheet
        key={editing ? `${schedule.id}:${editing.day}` : 'closed'}
        schedule={schedule}
        day={editing}
        onClose={() => setEditing(null)}
        onSaved={({ scheduleName, forked }) => {
          setBanner(
            forked
              ? `Saved as ${scheduleName} — your active program is now the custom copy.`
              : `Saved changes to ${scheduleName}.`
          );
        }}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: C.bg },
  scroll: { padding: 20, gap: 16, paddingBottom: 40 },
  headerRow: { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', gap: 12 },
  screenTitle: { fontFamily: F.display, fontSize: 22, fontWeight: '700', letterSpacing: 5, color: C.text },
  sub: { fontSize: 12.5, color: C.textDim, marginTop: 4 },
  livePill: {
    borderWidth: 1,
    borderColor: C.cyanSoft,
    backgroundColor: C.cyanFaint,
    borderRadius: radius.pill,
    paddingHorizontal: 9,
    paddingVertical: 4,
    marginTop: 2,
  },
  liveText: { fontFamily: F.display, fontSize: 9, fontWeight: '700', letterSpacing: 1.1, color: C.cyan },
  banner: {
    fontSize: 12,
    color: C.green,
    lineHeight: 17,
    backgroundColor: C.greenFaint,
    borderWidth: 1,
    borderColor: C.greenSoft,
    borderRadius: radius.md,
    paddingHorizontal: 12,
    paddingVertical: 9,
  },
  nameRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 10 },
  scheduleName: { fontFamily: F.display, fontSize: 24, fontWeight: '700', marginTop: 6, lineHeight: 29 },
  scheduleDesc: { fontSize: 12.5, color: C.textDim, marginTop: 4, lineHeight: 18 },
  customPill: {
    borderWidth: 1,
    borderColor: C.cyanSoft,
    backgroundColor: C.cyanFaint,
    borderRadius: radius.pill,
    paddingHorizontal: 8,
    paddingVertical: 3,
    marginTop: 2,
  },
  customPillText: { fontFamily: F.display, fontSize: 9, fontWeight: '700', letterSpacing: 1.1, color: C.cyan },
  progressHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 16, marginBottom: 8 },
  todayLine: { fontSize: 13, color: C.textDim, marginTop: 12 },
  doneLine: { fontSize: 12, color: C.textFaint, marginTop: 4 },
  actions: { flexDirection: 'row', gap: 10, marginTop: 12 },
  note: { fontSize: 11.5, color: C.textFaint, marginTop: 10, lineHeight: 16 },
  blockHead: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  blockSub: { fontSize: 12, color: C.textDim, marginTop: 4 },
  weekRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: C.border,
    gap: 10,
    marginTop: 6,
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
  doneMark: { color: C.green, fontSize: 12, fontWeight: '700' },
  editMark: {
    fontFamily: F.display,
    fontSize: 8.5,
    fontWeight: '700',
    letterSpacing: 1,
    color: C.textFaint,
  },
  hint: { fontSize: 12, color: C.textFaint, lineHeight: 18, textAlign: 'center' },
  sheetTitle: { fontFamily: F.display, fontSize: 22, fontWeight: '700', color: C.text },
  sheetSub: { fontSize: 12.5, color: C.textDim, marginTop: 6, lineHeight: 18, marginBottom: 8 },
  scheduleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 13,
    paddingHorizontal: 12,
    borderBottomWidth: 1,
    borderBottomColor: C.border,
    borderRadius: radius.md,
  },
  scheduleMain: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 10 },
  deleteLink: {
    fontFamily: F.display,
    fontSize: 8.5,
    fontWeight: '700',
    letterSpacing: 1,
    color: C.pink,
  },
  scheduleRowActive: { backgroundColor: C.greenFaint, borderBottomColor: C.greenSoft },
  scheduleRowName: { fontFamily: F.display, fontSize: 15, fontWeight: '700', color: C.text },
  scheduleRowSub: { fontSize: 11.5, color: C.textFaint, marginTop: 3 },
  activeTag: { fontFamily: F.display, fontSize: 9, fontWeight: '700', letterSpacing: 1.1, color: C.green },
  confirmBox: {
    backgroundColor: C.pinkFaint,
    borderWidth: 1,
    borderColor: C.pinkSoft,
    borderRadius: radius.md,
    padding: 12,
    marginVertical: 8,
  },
  confirmText: { fontSize: 12, color: C.textDim, lineHeight: 17 },
  confirmActions: { flexDirection: 'row', gap: 10, marginTop: 12 },
});
