import React from 'react';
import { Linking, Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { router, useLocalSearchParams } from 'expo-router';
import { LaneDiagram } from '@/components/LaneDiagram';
import { Plate } from '@/components/Plate';
import { Fresh, SlotRow, useStatusText } from '@/components/SlotRow';
import { Button, EmptyState, Header, Screen, SectionTitle } from '@/components/ui';
import { fmtTime, inMinutes, rupee } from '@/lib/format';
import { isProbablyFree, tone } from '@/lib/status';
import { useToast } from '@/components/Toast';
import { useNow, useSlotState, useStore, useT } from '@/store/AppStore';
import { colors, fonts, radius, type } from '@/theme';

function Info({ icon, label, value }: { icon: React.ComponentProps<typeof Ionicons>['name']; label: string; value: string }) {
  return (
    <View style={styles.info}>
      <Ionicons name={icon} size={20} color={colors.sign} />
      <Text style={type.small}>{label}</Text>
      <Text style={[type.h3, { fontFamily: fonts.bold }]}>{value}</Text>
    </View>
  );
}

export default function SlotScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const t = useT();
  const now = useNow();
  const { slots, lanes, areas, actions } = useStore();
  const stateOf = useSlotState();
  const statusText = useStatusText();
  const toast = useToast();
  const slot = slots.find((s) => s.id === id);

  if (!slot) {
    return (
      <Screen header={<Header title={t('slotNotFound')} />}>
        <EmptyState icon="alert-circle-outline" title={t('slotNotFound')} body={t('notGali')} />
      </Screen>
    );
  }

  const lane = lanes.find((l) => l.id === slot.laneId);
  const area = areas.find((a) => a.id === slot.areaId);
  const bays = slots.filter((s) => s.laneId === slot.laneId);
  const st = stateOf(slot);
  const m = tone(st.status);
  const free = st.status === 'free';

  const alternatives = slots
    .filter((s) => s.id !== slot.id && s.areaId === slot.areaId && s.vehicle === slot.vehicle && stateOf(s).status === 'free')
    .sort((a, b) => a.walkMin - b.walkMin)
    .slice(0, 2);

  const detail = (() => {
    switch (st.status) {
      case 'free':
        return t('detailFree');
      case 'occupied':
        return t('detailBusy', { time: fmtTime(st.until ?? 0), n: inMinutes((st.until ?? 0) - now) });
      case 'full':
        return t('detailFull', { time: fmtTime(st.until ?? 0) });
      case 'soon':
        return t('detailSoon');
      case 'over':
        return t('detailOver');
      case 'reported':
        return t('detailReported');
      case 'stand':
        return t('standHeldNote');
      case 'blocked':
        return t('detailBlocked');
      default:
        return t('detailPaused');
    }
  })();

  const navigate = () => {
    Linking.openURL(`https://www.google.com/maps/search/?api=1&query=${slot.lat},${slot.lng}`).catch(() => {});
  };

  return (
    <Screen
      header={
        <Header
          title={t('bay', { n: slot.label })}
          subtitle={`${lane?.name ?? ''}, ${area?.name ?? ''}`}
          right={
            <Pressable onPress={() => router.push({ pathname: '/report/[id]', params: { id: slot.id } })} hitSlop={8} style={styles.flag}>
              <Ionicons name="flag-outline" size={20} color={colors.ink2} />
            </Pressable>
          }
        />
      }
      footer={
        free ? (
          <>
            <Button label={t('scanHere')} variant="orange" icon="qr-code" onPress={() => router.navigate('/scan')} />
            <Button label={t('demoSkip')} variant="ghost" small onPress={() => router.push({ pathname: '/book/[id]', params: { id: slot.id } })} />
          </>
        ) : (
          <Button label={t('seeFree')} onPress={() => router.navigate('/')} />
        )
      }
    >
      <View style={{ paddingHorizontal: 16 }}>
        <LaneDiagram title={`${lane?.name ?? ''}, ${area?.name ?? ''}`} bays={bays} stateOf={stateOf} highlightId={slot.id} onPressBay={(b) => router.replace({ pathname: '/slot/[id]', params: { id: b.id } })} />

        <View style={[styles.banner, { backgroundColor: m.bg }]}>
          <Ionicons name={m.icon} size={28} color={m.fg} />
          <View style={{ flex: 1, gap: 2 }}>
            <Text style={[type.h2, { color: m.fg }]}>{isProbablyFree(slot, st, now) ? t('stProbablyFree') : statusText(st)}</Text>
            <Text style={[type.body, { color: colors.ink2 }]}>{detail}</Text>
          </View>
          {st.session && st.status !== 'free' ? <Plate number={st.session.plate} masked size="sm" /> : null}
        </View>
        <View style={{ marginTop: 8 }}>
          <Fresh at={slot.updatedAt} />
        </View>

        {st.status === 'free' || st.status === 'reported' ? (
          <View style={styles.confirm}>
            <Text style={type.h3}>{t('confirmTitle')}</Text>
            <Text style={type.small}>{t('confirmBody')}</Text>
            <View style={{ flexDirection: 'row', gap: 10, marginTop: 6 }}>
              <Pressable
                style={[styles.confirmBtn, { borderColor: colors.free }]}
                onPress={async () => (await actions.reportSlot(slot.id, 'free')) && toast(t('confirmThanks'))}
              >
                <Ionicons name="checkmark" size={18} color={colors.free} />
                <Text style={[type.body, { color: colors.free, fontFamily: fonts.bold }]}>{t('confirmYes')}</Text>
              </Pressable>
              <Pressable
                style={[styles.confirmBtn, { borderColor: colors.busy }]}
                onPress={async () => (await actions.reportSlot(slot.id, 'occupied')) && toast(t('confirmTaken'))}
              >
                <Ionicons name="close" size={18} color={colors.busy} />
                <Text style={[type.body, { color: colors.busy, fontFamily: fonts.bold }]}>{t('confirmNo')}</Text>
              </Pressable>
            </View>
          </View>
        ) : null}

        {slot.stand ? (
          <Pressable style={styles.stand} onPress={() => router.push('/stand')}>
            <Text style={type.h3}>{t('standAutosHere', { n: slot.stand.autosHere, total: slot.stand.autosTotal })}</Text>
            <Text style={type.small}>{t('standLimitNote', { n: slot.stand.maxStayMin })}</Text>
            <Text style={[type.small, { color: colors.sign, fontFamily: fonts.bold }]}>{t('standOpenPage')} ›</Text>
          </Pressable>
        ) : null}

        <View style={styles.grid}>
          <Info icon="pricetag" label={t('price')} value={slot.pricePerHour > 0 ? `${rupee(slot.pricePerHour)}${t('perHour')}` : t('freeOfCost')} />
          <Info icon={slot.vehicle === 'car' ? 'car-sport' : 'bicycle'} label={t('forVehicle')} value={slot.vehicle === 'car' ? t('car') : t('bike')} />
          <Info icon="walk" label={t('distance')} value={`${t('walkMin', { n: slot.walkMin })}, ${slot.distanceM} m`} />
          <Info icon="time" label={t('openHours')} value={slot.hours} />
        </View>

        <View style={styles.verified}>
          <Ionicons name="shield-checkmark" size={22} color={colors.free} />
          <View style={{ flex: 1 }}>
            <Text style={type.h3}>{slot.kind === 'public' ? t('verifiedPublic') : t('verifiedPrivate', { host: lane?.host ?? '' })}</Text>
            <Text style={type.small}>{slot.kind === 'public' ? t('verifiedPublicBody') : t('verifiedPrivateBody')}</Text>
          </View>
        </View>
      </View>

      <SectionTitle title={t('rules')} />
      <View style={{ paddingHorizontal: 16, gap: 10 }}>
        {slot.rules.map((r) => (
          <View key={r} style={{ flexDirection: 'row', gap: 10 }}>
            <Ionicons name="checkmark-circle" size={20} color={colors.sign} style={{ marginTop: 1 }} />
            <Text style={[type.body, { flex: 1 }]}>{r}</Text>
          </View>
        ))}
      </View>

      <Button label={t('navigate')} variant="outline" icon="navigate" onPress={navigate} style={{ marginHorizontal: 16, marginTop: 22 }} />

      {!free && alternatives.length > 0 ? (
        <>
          <SectionTitle title={t('tryThese')} />
          {alternatives.map((a) => (
            <SlotRow key={a.id} slot={a} state={stateOf(a)} onPress={() => router.replace({ pathname: '/slot/[id]', params: { id: a.id } })} />
          ))}
        </>
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  flag: { width: 40, height: 40, borderRadius: 20, backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: colors.line, alignItems: 'center', justifyContent: 'center' },
  stand: { marginTop: 14, backgroundColor: colors.standSoft, borderRadius: radius.card, padding: 14, gap: 4 },
  confirm: { marginTop: 14, backgroundColor: colors.freeSoft, borderRadius: radius.card, padding: 14, gap: 4 },
  confirmBtn: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, minHeight: 46, borderRadius: radius.row, borderWidth: 1.5, backgroundColor: '#FFFFFF', paddingHorizontal: 8 },
  banner: { flexDirection: 'row', alignItems: 'center', gap: 12, borderRadius: radius.card, padding: 16, marginTop: 14 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginTop: 14 },
  info: { width: '48%', flexGrow: 1, backgroundColor: '#FFFFFF', borderRadius: radius.row, borderWidth: 1, borderColor: colors.line, padding: 14, gap: 4 },
  verified: { flexDirection: 'row', alignItems: 'center', gap: 12, marginTop: 14, backgroundColor: '#FFFFFF', borderRadius: radius.row, borderWidth: 1, borderColor: colors.line, padding: 14 },
});
