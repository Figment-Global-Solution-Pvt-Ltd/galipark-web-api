import React, { useCallback, useEffect, useState } from 'react';
import { Pressable, StyleSheet, Switch, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { Plate } from '@/components/Plate';
import { VehicleIcon, useStatusText } from '@/components/SlotRow';
import { Button, Header, Screen, SectionTitle, StatusPill } from '@/components/ui';
import { api, type HostDashboard, type SlotView } from '@/api';
import { DEMO_HOST_NAME } from '@/api/client';
import { fmtTime, rupee } from '@/lib/format';
import { useSlotState, useStore } from '@/store/AppStore';
import { colors, fonts, radius, type } from '@/theme';


export default function OwnerHome() {
  const { actions } = useStore();
  const stateOf = useSlotState();
  const statusText = useStatusText();

  // the host's own data comes from the host endpoints (the demo acts as a seeded host)
  const [dash, setDash] = useState<HostDashboard | null>(null);
  const [views, setViews] = useState<SlotView[] | null>(null);
  const [failed, setFailed] = useState(false);
  const load = useCallback(async () => {
    try {
      const [d, v] = await Promise.all([api.hostDashboard(), api.hostSlots()]);
      setDash(d);
      setViews(v);
      setFailed(false);
    } catch {
      setFailed(true);
    }
  }, []);
  useEffect(() => {
    const first = setTimeout(load, 0);
    const id = setInterval(load, 10000);
    return () => {
      clearTimeout(first);
      clearInterval(id);
    };
  }, [load]);

  if (!dash || !views) {
    return (
      <Screen header={<Header title="Host dashboard" subtitle={DEMO_HOST_NAME} />}>
        <Text style={[type.body, { textAlign: 'center', marginTop: 40 }]}>{failed ? 'Could not load the host dashboard. Check the connection.' : 'Loading...'}</Text>
        {failed ? <Button label="Try again" variant="outline" style={{ marginHorizontal: 16, marginTop: 16 }} onPress={load} /> : null}
      </Screen>
    );
  }

  const own = views.map((v) => v.slot);
  const sessions = dash.bookings;
  const week = dash.earnings.week.map((d) => d.amount);
  const days = dash.earnings.week.map((d) => ['S', 'M', 'T', 'W', 'T', 'F', 'S'][new Date(`${d.date}T00:00:00`).getDay()]);
  const today = dash.earnings.today;
  const month = dash.earnings.month;
  const max = Math.max(1, ...week);

  return (
    <Screen
      header={<Header title="Host dashboard" subtitle={DEMO_HOST_NAME} />}
      footer={<Button label="List another space" icon="add" onPress={() => router.push('/owner/add')} />}
    >
      <View style={styles.hero}>
        <Text style={styles.heroLabel}>Earned this month</Text>
        <Text style={styles.heroNum}>{rupee(month)}</Text>
        <Text style={styles.heroSub}>{`Today ${rupee(today)}`}</Text>
        <View style={styles.bars}>
          {week.map((v, i) => (
            <View key={i} style={{ alignItems: 'center', gap: 6, flex: 1 }}>
              <View style={{ height: 70, justifyContent: 'flex-end' }}>
                <View style={[styles.bar, { height: Math.max(8, (v / max) * 70), backgroundColor: i === week.length - 1 ? colors.orange : 'rgba(255,255,255,0.35)' }]} />
              </View>
              <Text style={styles.barDay}>{days[i]}</Text>
            </View>
          ))}
        </View>
      </View>

      <View style={styles.note}>
        <Ionicons name="information-circle" size={22} color={colors.sign} />
        <Text style={[type.body, { flex: 1 }]}>Only space inside your own property can be listed, such as a driveway, compound or shop front. The public lane in front of your house is not yours to rent.</Text>
      </View>

      <SectionTitle title="Your spaces" />
      <View style={{ paddingHorizontal: 16, gap: 10 }}>
        {own.map((s) => {
          const st = stateOf(s);
          return (
            <View key={s.id} style={styles.space}>
              <View style={styles.spaceTop}>
                <View style={styles.vIcon}>
                  <VehicleIcon type={s.vehicle} size={22} color={colors.ink} />
                </View>
                <View style={{ flex: 1, gap: 4 }}>
                  <Text style={type.h3}>{`Bay ${s.label}`}</Text>
                  <Text style={type.small}>{`${rupee(s.pricePerHour)} per hour, ${s.hours}`}</Text>
                </View>
                <StatusPill status={st.status} />
              </View>
              <View style={styles.spaceBottom}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, flex: 1 }}>
                  <Switch value={s.active} onValueChange={async (on) => { try { await api.hostUpdateSlot(s.id, { active: on }); } finally { load(); actions.refresh(); } }} trackColor={{ true: colors.free, false: colors.line }} />
                  <Text style={type.small}>{s.active ? 'Open for drivers' : 'Paused'}</Text>
                </View>
                <Pressable style={styles.qrBtn} onPress={() => router.push({ pathname: '/owner/qr/[id]', params: { id: s.id } })}>
                  <Ionicons name="qr-code" size={18} color={colors.sign} />
                  <Text style={styles.qrText}>QR sticker</Text>
                </Pressable>
              </View>
              {st.status === 'over' ? <Text style={[type.small, { color: colors.over }]}>This vehicle has stayed past its time. You can ask the driver to move.</Text> : null}
              {st.status !== 'free' && st.status !== 'paused' && st.until ? <Text style={type.small}>{statusText(st)}</Text> : null}
            </View>
          );
        })}
      </View>

      <SectionTitle title="Recent bookings" />
      <View style={{ paddingHorizontal: 16, gap: 10 }}>
        {sessions.length === 0 ? <Text style={type.body}>No bookings yet. Stick your QR near the gate to get started.</Text> : null}
        {sessions.slice(0, 6).map((s, i) => {
          return (
            <View key={`${s.slotCode}-${s.startedAt}-${i}`} style={styles.booking}>
              <View style={{ flex: 1, gap: 5 }}>
                <Plate number={s.plate} masked size="sm" />
                <Text style={type.small}>{`Bay ${s.bay ?? ''}, ${fmtTime(s.startedAt)} to ${fmtTime(s.endsAt)}`}</Text>
              </View>
              <View style={{ alignItems: 'flex-end', gap: 4 }}>
                <Text style={type.h3}>{rupee(s.fee)}</Text>
                {s.status === 'active' ? <Text style={[type.small, { color: colors.free, fontFamily: fonts.bold }]}>Live</Text> : <Text style={type.small}>Done</Text>}
              </View>
            </View>
          );
        })}
      </View>
      <Text style={[type.tiny, { textAlign: 'center', marginTop: 20 }]}>Booking history for this host is demo data in the database.</Text>
    </Screen>
  );
}

const styles = StyleSheet.create({
  hero: { backgroundColor: colors.ink, marginHorizontal: 16, borderRadius: radius.hero, padding: 20 },
  heroLabel: { color: 'rgba(255,255,255,0.7)', fontFamily: fonts.semi, fontSize: 14, lineHeight: 20 },
  heroNum: { color: '#FFFFFF', fontFamily: fonts.black, fontSize: 44, lineHeight: 54, letterSpacing: -1 },
  heroSub: { color: colors.orange, fontFamily: fonts.bold, fontSize: 15, lineHeight: 22 },
  bars: { flexDirection: 'row', gap: 8, marginTop: 14 },
  bar: { width: '100%', minWidth: 18, borderRadius: 6 },
  barDay: { color: 'rgba(255,255,255,0.6)', fontFamily: fonts.semi, fontSize: 11, lineHeight: 16 },
  note: { flexDirection: 'row', gap: 10, marginHorizontal: 16, marginTop: 16, backgroundColor: colors.signSoft, borderRadius: radius.row, padding: 14 },
  space: { backgroundColor: '#FFFFFF', borderRadius: radius.card, borderWidth: 1, borderColor: colors.line, padding: 14, gap: 10 },
  spaceTop: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  spaceBottom: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  vIcon: { width: 42, height: 42, borderRadius: 12, backgroundColor: colors.bg, alignItems: 'center', justifyContent: 'center' },
  qrBtn: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 12, height: 38, borderRadius: 12, backgroundColor: colors.signSoft },
  qrText: { fontFamily: fonts.bold, fontSize: 13, lineHeight: 18, color: colors.sign },
  booking: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#FFFFFF', borderRadius: radius.row, borderWidth: 1, borderColor: colors.line, padding: 12 },
});
