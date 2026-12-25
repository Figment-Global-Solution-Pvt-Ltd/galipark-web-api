import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import { fmtAgo, fmtTime, rupee } from '@/lib/format';
import { isProbablyFree, tone } from '@/lib/status';
import { useNow, useStore, useT } from '@/store/AppStore';
import { colors, fonts, radius, type } from '@/theme';
import type { Slot, SlotState, VehicleType } from '@/types';
import { Meta } from './ui';

export function VehicleIcon({ type: v, size = 20, color = colors.ink2 }: { type: VehicleType; size?: number; color?: string }) {
  return v === 'car' ? (
    <Ionicons name="car-sport" size={size} color={color} />
  ) : (
    <MaterialCommunityIcons name="motorbike" size={size} color={color} />
  );
}

export function useStatusText() {
  const t = useT();
  return (st: SlotState): string => {
    switch (st.status) {
      case 'free':
        return t('stFree');
      case 'occupied':
        return t('freeAt', { time: fmtTime(st.until ?? 0) });
      case 'soon':
        return t('stSoon');
      case 'over':
        return t('stOver');
      case 'reported':
        return t('stReported');
      case 'full':
        return t('stFull');
      case 'blocked':
        return t('stBlocked');
      case 'stand':
        return t('stStand');
      default:
        return t('stPaused');
    }
  };
}

/** "Updated 5 min ago": when anyone last parked, left or reported on this slot. */
export function Fresh({ at }: { at?: number }) {
  const t = useT();
  const now = useNow();
  return <Meta icon="time-outline" text={at ? t('updatedAt', { when: fmtAgo(t, at, now) }) : t('noActivity')} />;
}

export function SlotRow({ slot, state, onPress }: { slot: Slot; state: SlotState; onPress: () => void }) {
  const t = useT();
  const statusText = useStatusText();
  const m = tone(state.status);
  const { lanes } = useStore();
  const now = useNow();
  const lane = lanes.find((l) => l.id === slot.laneId);
  const label = isProbablyFree(slot, state, now) ? t('stProbablyFree') : statusText(state);
  return (
    <Pressable onPress={onPress} style={({ pressed }) => [styles.row, pressed && { backgroundColor: colors.signSoft }]}>
      <View style={[styles.bar, { backgroundColor: m.fg }]} />
      <View style={styles.vehicle}>
        <VehicleIcon type={slot.vehicle} size={22} color={colors.ink} />
      </View>
      <View style={{ flex: 1, gap: 3 }}>
        <Text style={type.h3} numberOfLines={1}>
          {t('bay', { n: slot.label })}
          <Text style={type.small}>{`   ${lane?.name ?? ''}`}</Text>
        </Text>
        <Text style={type.small} numberOfLines={1}>
          {lane?.hint}
        </Text>
        <View style={styles.metaRow}>
          <Meta icon={slot.kind === 'public' ? 'business-outline' : 'home-outline'} text={slot.kind === 'public' ? t('public') : t('private')} />
          <Meta icon="pricetag-outline" text={slot.pricePerHour > 0 ? `${rupee(slot.pricePerHour)}${t('perHour')}` : t('freeOfCost')} />
          <Meta icon="walk-outline" text={t('walkMin', { n: slot.walkMin })} />
        </View>
        <Fresh at={slot.updatedAt} />
      </View>
      <View style={styles.right}>
        <Text style={[styles.status, { color: m.fg }]} numberOfLines={2}>
          {label}
        </Text>
        <Ionicons name="chevron-forward" size={18} color={colors.muted} />
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: '#FFFFFF',
    borderRadius: radius.row,
    borderWidth: 1,
    borderColor: colors.line,
    paddingVertical: 12,
    paddingRight: 12,
    paddingLeft: 10,
    marginHorizontal: 16,
    marginBottom: 10,
    overflow: 'hidden',
  },
  bar: { width: 5, alignSelf: 'stretch', borderRadius: 3 },
  vehicle: { width: 40, height: 40, borderRadius: 12, backgroundColor: colors.bg, alignItems: 'center', justifyContent: 'center' },
  metaRow: { flexDirection: 'row', flexWrap: 'wrap', columnGap: 12, rowGap: 2, marginTop: 2 },
  right: { alignItems: 'flex-end', gap: 4, maxWidth: 92 },
  status: { fontFamily: fonts.bold, fontSize: 13, lineHeight: 18, textAlign: 'right' },
});
