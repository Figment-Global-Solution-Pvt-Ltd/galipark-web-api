import React, { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { LaneDiagram } from '@/components/LaneDiagram';
import { Logo } from '@/components/Logo';
import { Plate } from '@/components/Plate';
import { SlotRow } from '@/components/SlotRow';
import { Button, Chip, EmptyState, Segmented } from '@/components/ui';
import { fmtClock } from '@/lib/format';
import { useNow, useSlotState, useStore, useT } from '@/store/AppStore';
import { colors, fonts, radius, type } from '@/theme';
import type { AreaId, SlotKind, VehicleType } from '@/types';

export default function Explore() {
  const insets = useSafeAreaInsets();
  const t = useT();
  const now = useNow();
  const { slots, mine, areas, lanes: allLanes } = useStore();
  const stateOf = useSlotState();

  const [areaId, setAreaId] = useState<AreaId | null>(null);
  const [vt, setVt] = useState<VehicleType>('car');
  const [kind, setKind] = useState<'all' | SlotKind>('all');
  const area = areas.find((a) => a.id === areaId) ?? areas[0];
  const areaIdNow = area?.id;
  const active = mine.find((m) => m.status === 'active');

  const rows = useMemo(
    () =>
      slots
        .filter((s) => s.areaId === areaIdNow && s.vehicle === vt && (kind === 'all' || s.kind === kind))
        .map((slot) => ({ slot, st: stateOf(slot) })),
    [slots, areaIdNow, vt, kind, stateOf],
  );
  const free = rows.filter((r) => r.st.status === 'free').sort((a, b) => a.slot.walkMin - b.slot.walkMin);
  const busy = rows.filter((r) => r.st.status !== 'free').sort((a, b) => (a.st.until ?? 0) - (b.st.until ?? 0));

  // the lane with the most free bays for this vehicle type is shown in the hero
  const heroLane = useMemo(() => {
    const lanes = allLanes.filter((l) => l.areaId === areaIdNow);
    let best = lanes[0];
    let bestFree = -1;
    for (const l of lanes) {
      const n = slots.filter((s) => s.laneId === l.id && s.vehicle === vt && stateOf(s).status === 'free').length;
      if (n > bestFree) {
        best = l;
        bestFree = n;
      }
    }
    return best;
  }, [areaIdNow, allLanes, vt, slots, stateOf]);
  const heroBays = slots.filter((s) => s.laneId === heroLane?.id);

  const openSlot = (id: string) => router.push({ pathname: '/slot/[id]', params: { id } });

  return (
    <ScrollView style={{ flex: 1, backgroundColor: colors.bg }} showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 32 }}>
      <View style={[styles.hero, { paddingTop: insets.top + 14 }]}>
        <View style={styles.heroTop}>
          <Logo onDark />
          <Pressable onPress={() => router.push('/profile')} hitSlop={8} style={styles.avatar}>
            <Ionicons name="person" size={18} color="#FFFFFF" />
          </Pressable>
        </View>

        <Text style={styles.greet}>{t('greeting')}</Text>
        <Text style={styles.headline}>
          {free.length === 1 ? t('freeHeadlineOne', { place: area?.landmark ?? '' }) : t('freeHeadline', { n: free.length, place: area?.landmark ?? '' })}
        </Text>

        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, paddingVertical: 14 }}>
          {areas.map((a) => (
            <Chip key={a.id} label={a.name} selected={a.id === areaIdNow} onDark onPress={() => setAreaId(a.id)} />
          ))}
        </ScrollView>

        <Segmented
          onDark
          value={vt}
          onChange={setVt}
          options={[
            { key: 'car', label: t('car'), icon: 'car-sport' },
            { key: 'bike', label: t('bike'), icon: 'bicycle' },
          ]}
        />

        {heroLane ? (
          <View style={{ marginTop: 16 }}>
            <LaneDiagram
              title={`${heroLane.name}, ${area?.name ?? ''}`}
              bays={heroBays}
              stateOf={stateOf}
              onPressBay={(b) => openSlot(b.id)}
            />
          </View>
        ) : null}

        <Button label={t('scanToPark')} variant="orange" icon="qr-code" style={{ marginTop: 16 }} onPress={() => router.navigate('/scan')} />
      </View>

      {active ? (
        <Pressable
          onPress={() => router.push({ pathname: '/session/[id]', params: { id: active.id } })}
          style={styles.active}
        >
          <View style={{ gap: 6, flex: 1 }}>
            <Text style={[type.small, { color: 'rgba(255,255,255,0.7)' }]}>{t('parkedNow')}</Text>
            <Plate number={active.plate} size="sm" />
          </View>
          <View style={{ alignItems: 'flex-end' }}>
            <Text style={styles.activeTime}>{now < active.endsAt ? fmtClock(active.endsAt - now) : t('timeOver')}</Text>
            <Text style={[type.small, { color: 'rgba(255,255,255,0.7)' }]}>{t('viewSession')}</Text>
          </View>
        </Pressable>
      ) : null}

      <Pressable onPress={() => router.push('/stand')} style={styles.stand}>
        <Ionicons name="car" size={24} color={colors.stand} />
        <View style={{ flex: 1, gap: 2 }}>
          <Text style={type.h3}>{t('standTitle')}</Text>
          <Text style={type.small}>{t('standBody')}</Text>
        </View>
        <Ionicons name="chevron-forward" size={20} color={colors.stand} />
      </Pressable>

      <View style={styles.filters}>
        <Chip label={t('all')} selected={kind === 'all'} onPress={() => setKind('all')} />
        <Chip label={t('public')} icon="business-outline" selected={kind === 'public'} onPress={() => setKind('public')} />
        <Chip label={t('private')} icon="home-outline" selected={kind === 'private'} onPress={() => setKind('private')} />
      </View>

      {rows.length === 0 ? (
        <EmptyState icon="car-outline" title={t('noSlots')} body={t('noSlotsBody')} />
      ) : null}

      {free.length > 0 ? (
        <>
          <Text style={styles.section}>{t('sectionFree')}</Text>
          {free.map(({ slot, st }) => (
            <SlotRow key={slot.id} slot={slot} state={st} onPress={() => openSlot(slot.id)} />
          ))}
        </>
      ) : null}

      {busy.length > 0 ? (
        <>
          <Text style={styles.section}>{t('sectionBusy')}</Text>
          {busy.map(({ slot, st }) => (
            <SlotRow key={slot.id} slot={slot} state={st} onPress={() => openSlot(slot.id)} />
          ))}
        </>
      ) : null}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  hero: {
    backgroundColor: colors.sign,
    paddingHorizontal: 16,
    paddingBottom: 20,
    borderBottomLeftRadius: radius.hero,
    borderBottomRightRadius: radius.hero,
  },
  heroTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  avatar: { width: 36, height: 36, borderRadius: 18, backgroundColor: 'rgba(255,255,255,0.18)', alignItems: 'center', justifyContent: 'center' },
  greet: { marginTop: 22, color: 'rgba(255,255,255,0.78)', fontFamily: fonts.semi, fontSize: 15, lineHeight: 22 },
  headline: { color: '#FFFFFF', fontFamily: fonts.black, fontSize: 28, lineHeight: 37, letterSpacing: -0.4, marginTop: 2 },
  active: {
    marginHorizontal: 16,
    marginTop: 16,
    backgroundColor: colors.ink,
    borderRadius: radius.card,
    padding: 16,
    flexDirection: 'row',
    alignItems: 'center',
  },
  activeTime: { color: '#FFFFFF', fontFamily: fonts.black, fontSize: 26, lineHeight: 34, fontVariant: ['tabular-nums'] },
  stand: { flexDirection: 'row', alignItems: 'center', gap: 12, marginHorizontal: 16, marginTop: 16, padding: 14, borderRadius: radius.card, backgroundColor: colors.standSoft },
  filters: { flexDirection: 'row', gap: 8, paddingHorizontal: 16, marginTop: 18 },
  section: { ...type.h2, paddingHorizontal: 16, marginTop: 20, marginBottom: 10 },
});
