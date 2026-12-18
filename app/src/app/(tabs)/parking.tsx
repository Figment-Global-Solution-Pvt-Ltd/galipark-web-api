import React from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Plate } from '@/components/Plate';
import { VehicleIcon } from '@/components/SlotRow';
import { Button, EmptyState } from '@/components/ui';
import { fmtClock, fmtDay, fmtMinutes, fmtTime, rupee } from '@/lib/format';
import { useNow, useStore, useT } from '@/store/AppStore';
import { colors, fonts, radius, type } from '@/theme';

export default function Parking() {
  const insets = useSafeAreaInsets();
  const t = useT();
  const now = useNow();
  const { mine, slots, lanes } = useStore();

  const active = mine.filter((m) => m.status === 'active');
  const history = mine.filter((m) => m.status === 'ended').sort((a, b) => (b.endedAt ?? 0) - (a.endedAt ?? 0));
  const all = active.length + history.length;
  const hours = history.reduce((n, h) => n + h.durationMin, 0) / 60;
  const spent = history.reduce((n, h) => n + h.fee, 0);

  return (
    <ScrollView style={{ flex: 1, backgroundColor: colors.bg }} contentContainerStyle={{ paddingBottom: 32 }} showsVerticalScrollIndicator={false}>
      <View style={{ paddingTop: insets.top + 16, paddingHorizontal: 16 }}>
        <Text style={type.display}>{t('tabParking')}</Text>
      </View>

      {active.map((s) => {
        const slot = slots.find((x) => x.id === s.slotId);
        const over = now >= s.endsAt;
        return (
          <Pressable key={s.id} onPress={() => router.push({ pathname: '/session/[id]', params: { id: s.id } })} style={styles.active}>
            <View style={{ flex: 1, gap: 8 }}>
              <Text style={[type.small, { color: 'rgba(255,255,255,0.7)' }]}>{t('parkedNow')}</Text>
              <Plate number={s.plate} size="sm" />
              <Text style={{ color: '#FFFFFF', fontFamily: fonts.semi, fontSize: 14, lineHeight: 20 }}>
                {t('bay', { n: slot?.label ?? '' })}
              </Text>
            </View>
            <View style={{ alignItems: 'flex-end', gap: 2 }}>
              <Text style={[styles.clock, over && { color: '#FF8A80' }]}>{over ? t('timeOver') : fmtClock(s.endsAt - now)}</Text>
              <Text style={{ color: 'rgba(255,255,255,0.7)', fontFamily: fonts.medium, fontSize: 13, lineHeight: 19 }}>
                {t('endsAtTime', { time: fmtTime(s.endsAt) })}
              </Text>
            </View>
          </Pressable>
        );
      })}

      {all > 0 ? (
        <View style={styles.stats}>
          <View style={styles.stat}>
            <Text style={styles.statNum}>{all}</Text>
            <Text style={type.small}>{t('statTrips')}</Text>
          </View>
          <View style={styles.divider} />
          <View style={styles.stat}>
            <Text style={styles.statNum}>{hours.toFixed(hours % 1 === 0 ? 0 : 1)}</Text>
            <Text style={type.small}>{t('statHours')}</Text>
          </View>
          <View style={styles.divider} />
          <View style={styles.stat}>
            <Text style={styles.statNum}>{rupee(spent)}</Text>
            <Text style={type.small}>{t('statSpent')}</Text>
          </View>
        </View>
      ) : null}

      {all === 0 ? (
        <EmptyState
          icon="car-outline"
          title={t('noParkingTitle')}
          body={t('noParkingBody')}
          action={<Button label={t('scanToPark')} variant="orange" icon="qr-code" onPress={() => router.navigate('/scan')} style={{ marginTop: 8 }} />}
        />
      ) : null}

      {history.length > 0 ? (
        <>
          <Text style={styles.section}>{t('history')}</Text>
          {history.map((h) => {
            const slot = slots.find((x) => x.id === h.slotId);
            const lane = lanes.find((l) => l.id === slot?.laneId);
            return (
              <View key={h.id} style={styles.hRow}>
                <View style={styles.hIcon}>
                  <VehicleIcon type={h.vehicleType} size={22} color={colors.ink} />
                </View>
                <View style={{ flex: 1, gap: 4 }}>
                  <Text style={type.h3}>{`${t('bay', { n: slot?.label ?? '' })}, ${lane?.name ?? ''}`}</Text>
                  <Text style={type.small}>{`${fmtDay(h.startedAt, now)}, ${fmtTime(h.startedAt)}`}</Text>
                  <Plate number={h.plate} size="sm" />
                </View>
                <View style={{ alignItems: 'flex-end', gap: 2 }}>
                  <Text style={type.h3}>{h.fee > 0 ? rupee(h.fee) : t('freeOfCost')}</Text>
                  <Text style={type.small}>{fmtMinutes(h.durationMin)}</Text>
                </View>
              </View>
            );
          })}
        </>
      ) : null}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  active: { marginHorizontal: 16, marginTop: 16, backgroundColor: colors.ink, borderRadius: radius.card, padding: 16, flexDirection: 'row', alignItems: 'center' },
  clock: { color: '#FFFFFF', fontFamily: fonts.black, fontSize: 30, lineHeight: 38, fontVariant: ['tabular-nums'] },
  stats: { flexDirection: 'row', backgroundColor: '#FFFFFF', borderRadius: radius.card, borderWidth: 1, borderColor: colors.line, marginHorizontal: 16, marginTop: 16, paddingVertical: 16 },
  stat: { flex: 1, alignItems: 'center', gap: 2 },
  statNum: { fontFamily: fonts.black, fontSize: 22, lineHeight: 30, color: colors.ink },
  divider: { width: 1, backgroundColor: colors.line },
  section: { ...type.h2, paddingHorizontal: 16, marginTop: 24, marginBottom: 10 },
  hRow: { flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: '#FFFFFF', borderRadius: radius.row, borderWidth: 1, borderColor: colors.line, padding: 12, marginHorizontal: 16, marginBottom: 10 },
  hIcon: { width: 42, height: 42, borderRadius: 12, backgroundColor: colors.bg, alignItems: 'center', justifyContent: 'center' },
});
