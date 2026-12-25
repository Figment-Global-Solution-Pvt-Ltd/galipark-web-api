import React, { useEffect, useState } from 'react';
import { Alert, Linking, Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { router, useLocalSearchParams } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { PaySheet } from '@/components/PaySheet';
import { RideCard } from '@/components/RideCard';
import { Plate } from '@/components/Plate';
import { TimerRing } from '@/components/TimerRing';
import { useToast } from '@/components/Toast';
import { Button, EmptyState, Header, Screen } from '@/components/ui';
import { calcFee, fmtClock, fmtMinutes, fmtTime, rupee } from '@/lib/format';
import { warnMs } from '@/lib/notifications';
import { useNow, useStore, useT } from '@/store/AppStore';
import { colors, fonts, radius, type } from '@/theme';

const OK = '#2FD27B';
const WARN = '#FFC247';
const OVER = '#FF6B5E';

export default function SessionScreen() {
  const { id, pay } = useLocalSearchParams<{ id: string; pay?: string }>();
  const t = useT();
  const toast = useToast();
  const now = useNow();
  const { mine, slots, lanes, areas, actions } = useStore();
  const [extendOpen, setExtendOpen] = useState(false);
  const [payOpen, setPayOpen] = useState(false);

  const s = mine.find((m) => m.id === id);
  const slot = slots.find((x) => x.id === s?.slotId);

  useEffect(() => {
    if (pay === '1' && s && !s.paid) setPayOpen(true);
    // open the pay sheet once, right after booking a paid slot
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (!s || !slot || s.status !== 'active') {
    return (
      <Screen dark header={<Header dark title={t('sessionEnded')} />}>
        <StatusBar style="light" />
        <View style={{ paddingTop: 40 }}>
          <EmptyState icon="checkmark-done" title={t('sessionEnded')} body={t('sessionEndedBody')} action={<Button label={t('done')} variant="light" onPress={() => router.replace('/')} />} />
        </View>
      </Screen>
    );
  }

  const lane = lanes.find((l) => l.id === slot.laneId);
  const area = areas.find((a) => a.id === slot.areaId);
  const total = s.endsAt - s.startedAt;
  const remaining = s.endsAt - now;
  const phase = remaining > warnMs(s) ? 'ok' : remaining > 0 ? 'warn' : 'over';
  const color = phase === 'ok' ? OK : phase === 'warn' ? WARN : OVER;
  const owes = s.fee > 0 && !s.paid;

  const leave = () => {
    Alert.alert(t('leaveTitle'), t('leaveBody'), [
      { text: t('cancel'), style: 'cancel' },
      {
        text: t('imLeaving'),
        style: 'destructive',
        onPress: () => {
          actions.endSession(s.id);
          router.replace({ pathname: '/summary/[id]', params: { id: s.id } });
        },
      },
    ]);
  };

  const extend = (min: number) => {
    actions.extendSession(s.id, min);
    setExtendOpen(false);
    toast(t('extended', { n: fmtMinutes(min) }));
  };

  return (
    <Screen
      dark
      header={<Header dark title={t('bay', { n: slot.label })} subtitle={`${lane?.name ?? ''}, ${area?.name ?? ''}`} />}
    >
      <StatusBar style="light" />
      <View style={{ alignItems: 'center', paddingTop: 8, gap: 18 }}>
        <TimerRing size={276} stroke={16} progress={phase === 'over' ? 1 : remaining / total} color={color}>
          <Text style={styles.ringLabel}>{phase === 'over' ? t('overBy') : t('timeLeft')}</Text>
          <Text style={[styles.clock, { color: phase === 'ok' ? '#FFFFFF' : color }]}>
            {phase === 'over' ? `+${fmtClock(now - s.endsAt)}` : fmtClock(remaining)}
          </Text>
          <Text style={styles.ringSub}>{t('endsAtTime', { time: fmtTime(s.endsAt) })}</Text>
        </TimerRing>

        <Plate number={s.plate} size="lg" />

        {phase !== 'ok' ? (
          <View style={[styles.banner, { backgroundColor: phase === 'warn' ? 'rgba(255,194,71,0.16)' : 'rgba(255,107,94,0.16)' }]}>
            <Ionicons name={phase === 'warn' ? 'hourglass' : 'alarm'} size={22} color={color} />
            <Text style={[type.h3, { flex: 1, color: '#FFFFFF' }]}>{phase === 'warn' ? t('bannerWarn') : t('bannerOver')}</Text>
          </View>
        ) : null}

        <View style={styles.actions}>
          <Button label={t('extend')} variant="light" icon="add-circle" style={{ flex: 1 }} onPress={() => setExtendOpen(true)} />
          <Button label={t('imLeaving')} icon="exit-outline" style={{ flex: 1 }} onPress={leave} />
        </View>
      </View>

      <View style={styles.sheet}>
        <RideCard sessionId={s.id} />
        {owes ? (
          <View style={styles.owe}>
            <Ionicons name="wallet" size={22} color={colors.soon} />
            <View style={{ flex: 1 }}>
              <Text style={type.h3}>{t('payPending')}</Text>
              <Text style={type.small}>{`${rupee(s.fee)} ${t('toHost', { host: lane?.host ?? '' })}`}</Text>
            </View>
            <Button label={t('payShort')} small onPress={() => setPayOpen(true)} />
          </View>
        ) : null}

        <Detail label={t('fee')} value={s.fee > 0 ? `${rupee(s.fee)}${s.paid ? `  ${t('paid')}` : ''}` : t('freeOfCost')} />
        <Detail label={t('started')} value={fmtTime(s.startedAt)} />
        <Detail label={t('reminder')} value={fmtTime(s.endsAt - warnMs(s))} />

        <View style={styles.links}>
          <Pressable style={styles.link} onPress={() => Linking.openURL(`https://www.google.com/maps/search/?api=1&query=${slot.lat},${slot.lng}`).catch(() => {})}>
            <Ionicons name="navigate" size={20} color={colors.sign} />
            <Text style={styles.linkText}>{t('findMyCar')}</Text>
          </Pressable>
          <Pressable style={styles.link} onPress={() => router.push({ pathname: '/report/[id]', params: { id: slot.id } })}>
            <Ionicons name="flag-outline" size={20} color={colors.sign} />
            <Text style={styles.linkText}>{t('report')}</Text>
          </Pressable>
        </View>
      </View>

      <Modal transparent animationType="slide" visible={extendOpen} onRequestClose={() => setExtendOpen(false)}>
        <View style={styles.backdrop}>
          <View style={styles.extendSheet}>
            <Text style={type.h1}>{t('extendTitle')}</Text>
            <Text style={type.body}>{t('extendBody')}</Text>
            <View style={{ gap: 10, marginTop: 6 }}>
              {[30, 60, 120].map((m) => {
                const f = calcFee(slot.pricePerHour, m);
                return (
                  <Pressable key={m} style={styles.extOpt} onPress={() => extend(m)}>
                    <Text style={type.h2}>{`+ ${fmtMinutes(m)}`}</Text>
                    <Text style={[type.h3, { color: colors.sign }]}>{f > 0 ? `+ ${rupee(f)}` : t('freeOfCost')}</Text>
                  </Pressable>
                );
              })}
            </View>
            <Button label={t('cancel')} variant="ghost" onPress={() => setExtendOpen(false)} />
          </View>
        </View>
      </Modal>

      <PaySheet
        visible={payOpen}
        amount={s.fee}
        host={lane?.host ?? 'Host'}
        upi={slot.upi ?? 'host@upi'}
        onClose={() => setPayOpen(false)}
        onPaid={() => {
          actions.markPaid(s.id);
          setPayOpen(false);
          toast(t('payDone'));
        }}
      />
    </Screen>
  );
}

function Detail({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.detail}>
      <Text style={type.body}>{label}</Text>
      <Text style={type.h3}>{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  ringLabel: { color: 'rgba(255,255,255,0.7)', fontFamily: fonts.semi, fontSize: 15, lineHeight: 22 },
  clock: { fontFamily: fonts.black, fontSize: 56, lineHeight: 68, letterSpacing: -1, fontVariant: ['tabular-nums'] },
  ringSub: { color: 'rgba(255,255,255,0.7)', fontFamily: fonts.medium, fontSize: 14, lineHeight: 20 },
  banner: { flexDirection: 'row', alignItems: 'center', gap: 10, alignSelf: 'stretch', marginHorizontal: 16, padding: 14, borderRadius: radius.row },
  actions: { flexDirection: 'row', gap: 12, alignSelf: 'stretch', paddingHorizontal: 16 },
  sheet: { backgroundColor: '#FFFFFF', borderTopLeftRadius: radius.hero, borderTopRightRadius: radius.hero, marginTop: 24, padding: 20, gap: 14, minHeight: 280 },
  owe: { flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: colors.soonSoft, borderRadius: radius.row, padding: 12 },
  detail: { flexDirection: 'row', justifyContent: 'space-between' },
  links: { flexDirection: 'row', gap: 10, marginTop: 4 },
  link: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, height: 48, borderRadius: radius.row, backgroundColor: colors.signSoft },
  linkText: { fontFamily: fonts.bold, fontSize: 14, lineHeight: 20, color: colors.sign },
  backdrop: { flex: 1, backgroundColor: 'rgba(15,27,45,0.55)', justifyContent: 'flex-end' },
  extendSheet: { backgroundColor: '#FFFFFF', borderTopLeftRadius: radius.hero, borderTopRightRadius: radius.hero, padding: 22, paddingBottom: 34, gap: 8 },
  extOpt: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', borderRadius: radius.row, borderWidth: 1.5, borderColor: colors.line, padding: 16 },
});
