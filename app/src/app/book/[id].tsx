import React, { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { router, useLocalSearchParams } from 'expo-router';
import { VehicleRow } from '@/components/VehicleRow';
import { Button, Card, EmptyState, Header, Screen, SectionTitle } from '@/components/ui';
import { calcFee, fmtMinutes, fmtTime, rupee } from '@/lib/format';
import { warnMs } from '@/lib/notifications';
import { MAX_VEHICLES, useNow, useSlotState, useStore, useT } from '@/store/AppStore';
import { colors, fonts, radius, type } from '@/theme';

const DURATIONS = [30, 60, 120, 180, 240, 1];

export default function Book() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const t = useT();
  const now = useNow();
  const { slots, vehicles, mine, lanes, actions } = useStore();
  const stateOf = useSlotState();
  const slot = slots.find((s) => s.id === id);
  const [vehicleId, setVehicleId] = useState<string | null>(null);
  const [dur, setDur] = useState(60);
  const [busy, setBusy] = useState(false);

  const parkedIds = new Set(mine.filter((m) => m.status === 'active').map((m) => m.vehicleId));
  const eligible = (v: { id: string; type: string }) => !!slot && v.type === slot.vehicle && !parkedIds.has(v.id);
  const firstEligible = vehicles.find(eligible);

  useEffect(() => {
    const current = vehicles.find((v) => v.id === vehicleId);
    if (!current || !eligible(current)) setVehicleId(firstEligible?.id ?? null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [vehicles.length, slot?.id, mine.length]);

  if (!slot) {
    return (
      <Screen header={<Header compact title={t('slotNotFound')} />}>
        <EmptyState icon="alert-circle-outline" title={t('slotNotFound')} body={t('notGali')} />
      </Screen>
    );
  }

  const lane = lanes.find((l) => l.id === slot.laneId);
  const st = stateOf(slot);
  const stillFree = st.status === 'free';
  const vehicle = vehicles.find((v) => v.id === vehicleId);
  const fee = calcFee(slot.pricePerHour, dur);
  // on a lane shared with an auto stand a stay has a limit
  const limit = slot.stand?.maxStayMin;
  const durations = !limit ? DURATIONS : [...new Set([...DURATIONS.filter((d) => d === 1 || d <= limit), ...(limit < 60 ? [limit] : [])])];
  const tooLong = !!limit && dur > limit;
  const endsAt = now + dur * 60000;
  const remindMin = Math.round(warnMs({ startedAt: now, endsAt }) / 60000);

  const confirm = async () => {
    if (!vehicle || busy) return;
    setBusy(true);
    const s = await actions.startSession({ slot, vehicle, durationMin: dur });
    setBusy(false);
    if (!s) return; // the server said no (for example someone just took the slot): a message is shown
    router.replace({ pathname: '/session/[id]', params: { id: s.id, pay: fee > 0 ? '1' : '0' } });
  };

  return (
    <Screen
      header={<Header compact title={t('bookTitle')} subtitle={`${t('bay', { n: slot.label })}, ${lane?.name ?? ''}`} />}
      footer={
        <Button
          label={fee > 0 ? t('confirmPay', { amt: rupee(fee) }) : t('confirmPark')}
          variant="orange"
          icon="checkmark-circle"
          disabled={!vehicle || !stillFree || tooLong || busy}
          onPress={confirm}
        />
      }
    >
      {!stillFree ? (
        <View style={[styles.warn, { backgroundColor: colors.busySoft }]}>
          <Ionicons name="alert-circle" size={22} color={colors.busy} />
          <Text style={[type.h3, { flex: 1, color: colors.busy }]}>{t(st.status === 'stand' ? 'standHeldNote' : 'justTaken')}</Text>
        </View>
      ) : null}

      <SectionTitle title={t('selectVehicle')} />
      <View style={{ paddingHorizontal: 16, gap: 10 }}>
        {vehicles.length === 0 ? (
          <Card>
            <EmptyState
              icon="car-outline"
              title={t('noVehicles')}
              body={t('addFirstSub')}
              action={<Button label={t('addVehicle')} icon="add" small onPress={() => router.push('/vehicle-add')} />}
            />
          </Card>
        ) : null}
        {vehicles.map((v) => {
          const wrong = v.type !== slot.vehicle;
          const parked = parkedIds.has(v.id);
          return (
            <VehicleRow
              key={v.id}
              vehicle={v}
              selected={v.id === vehicleId}
              disabled={wrong || parked}
              note={wrong ? t(slot.vehicle === 'car' ? 'carSlotOnly' : 'bikeSlotOnly') : parked ? t('alreadyParked') : v.nickname}
              onPress={() => setVehicleId(v.id)}
            />
          );
        })}
        {vehicles.length > 0 && vehicles.length < MAX_VEHICLES ? (
          <Pressable onPress={() => router.push('/vehicle-add')} style={styles.addRow}>
            <Ionicons name="add-circle-outline" size={22} color={colors.sign} />
            <Text style={[type.h3, { color: colors.sign }]}>{t('addVehicle')}</Text>
          </Pressable>
        ) : null}
      </View>

      <SectionTitle title={t('howLong')} />
      <View style={styles.durations}>
        {durations.map((d) => {
          const on = d === dur;
          return (
            <Pressable key={d} onPress={() => setDur(d)} style={[styles.dur, on && styles.durOn]}>
              <Text style={[styles.durText, on && { color: '#FFFFFF' }]}>{d === 1 ? t('demoOneMin') : fmtMinutes(d)}</Text>
              {slot.pricePerHour > 0 && d !== 1 ? (
                <Text style={[type.tiny, on && { color: 'rgba(255,255,255,0.8)' }]}>{rupee(calcFee(slot.pricePerHour, d))}</Text>
              ) : null}
            </Pressable>
          );
        })}
      </View>

      {limit ? <Text style={[type.small, { paddingHorizontal: 16, paddingTop: 10, color: colors.stand }]}>{t('standLimitNote', { n: limit })}</Text> : null}

      <SectionTitle title={t('summary')} />
      <Card style={{ marginHorizontal: 16, gap: 12 }}>
        <Row label={t('starts')} value={t('now')} />
        <Row label={t('endsAt')} value={fmtTime(endsAt)} />
        <Row label={t('fee')} value={fee > 0 ? rupee(fee) : t('freeOfCost')} bold />
        <View style={styles.hr} />
        <View style={{ flexDirection: 'row', gap: 10 }}>
          <Ionicons name="notifications" size={18} color={colors.sign} style={{ marginTop: 2 }} />
          <Text style={[type.body, { flex: 1 }]}>{t('remindNote', { n: remindMin })}</Text>
        </View>
        <View style={{ flexDirection: 'row', gap: 10 }}>
          <Ionicons name="eye-off" size={18} color={colors.sign} style={{ marginTop: 2 }} />
          <Text style={[type.body, { flex: 1 }]}>{t('privacyNote')}</Text>
        </View>
      </Card>
    </Screen>
  );
}

function Row({ label, value, bold }: { label: string; value: string; bold?: boolean }) {
  return (
    <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
      <Text style={type.body}>{label}</Text>
      <Text style={bold ? styles.rowBold : type.h3}>{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  warn: { flexDirection: 'row', alignItems: 'center', gap: 10, marginHorizontal: 16, marginTop: 4, padding: 14, borderRadius: radius.row },
  addRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, height: 54, borderRadius: radius.row, borderWidth: 1.5, borderColor: colors.sign, borderStyle: 'dashed' },
  durations: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, paddingHorizontal: 16 },
  dur: { minWidth: '30%', flexGrow: 1, alignItems: 'center', paddingVertical: 12, borderRadius: radius.row, borderWidth: 1.5, borderColor: colors.line, backgroundColor: '#FFFFFF' },
  durOn: { backgroundColor: colors.sign, borderColor: colors.sign },
  durText: { fontFamily: fonts.bold, fontSize: 15, lineHeight: 22, color: colors.ink },
  hr: { height: 1, backgroundColor: colors.line },
  rowBold: { fontFamily: fonts.black, fontSize: 20, lineHeight: 28, color: colors.ink },
});
