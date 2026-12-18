import React, { useEffect, useRef } from 'react';
import { Animated, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { router, useLocalSearchParams } from 'expo-router';
import { Plate } from '@/components/Plate';
import { Button, Card, Screen } from '@/components/ui';
import { fmtMinutes, rupee } from '@/lib/format';
import { useStore, useT } from '@/store/AppStore';
import { colors, fonts, radius, type } from '@/theme';

export default function Summary() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const t = useT();
  const { mine, slots, lanes, areas } = useStore();
  const s = mine.find((m) => m.id === id);
  const slot = slots.find((x) => x.id === s?.slotId);
  const scale = useRef(new Animated.Value(0.3)).current;

  useEffect(() => {
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
    Animated.spring(scale, { toValue: 1, useNativeDriver: true, bounciness: 14 }).start();
  }, [scale]);

  const lane = lanes.find((l) => l.id === slot?.laneId);
  const area = areas.find((a) => a.id === slot?.areaId);
  const minutes = s ? Math.max(1, Math.round(((s.endedAt ?? s.endsAt) - s.startedAt) / 60000)) : 0;

  return (
    <Screen
      footer={<Button label={t('done')} onPress={() => router.replace('/')} />}
      contentStyle={{ paddingTop: 70, paddingHorizontal: 16, alignItems: 'center', gap: 14 }}
    >
      <Animated.View style={[styles.check, { transform: [{ scale }] }]}>
        <Ionicons name="checkmark" size={56} color="#FFFFFF" />
      </Animated.View>
      <Text style={[type.display, { textAlign: 'center' }]}>{t('sumTitle')}</Text>
      <Text style={[type.body, { textAlign: 'center', maxWidth: 320 }]}>{t('sumBody', { bay: slot?.label ?? '' })}</Text>
      {s ? <Plate number={s.plate} /> : null}

      <Card style={{ alignSelf: 'stretch', marginTop: 12, gap: 12 }}>
        <View style={styles.row}>
          <Text style={type.body}>{t('sumPlace')}</Text>
          <Text style={type.h3}>{`${lane?.name ?? ''}, ${area?.name ?? ''}`}</Text>
        </View>
        <View style={styles.row}>
          <Text style={type.body}>{t('sumTime')}</Text>
          <Text style={type.h3}>{fmtMinutes(minutes)}</Text>
        </View>
        <View style={styles.row}>
          <Text style={type.body}>{t('fee')}</Text>
          <Text style={type.h3}>{s && s.fee > 0 ? rupee(s.fee) : t('freeOfCost')}</Text>
        </View>
      </Card>

      <View style={styles.impact}>
        <Ionicons name="leaf" size={22} color={colors.free} />
        <Text style={[type.h3, { flex: 1 }]}>{t('sumImpact', { place: area?.landmark ?? '' })}</Text>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  check: { width: 112, height: 112, borderRadius: 56, backgroundColor: colors.free, alignItems: 'center', justifyContent: 'center' },
  row: { flexDirection: 'row', justifyContent: 'space-between', gap: 12 },
  impact: { flexDirection: 'row', alignItems: 'center', gap: 12, alignSelf: 'stretch', backgroundColor: colors.freeSoft, borderRadius: radius.row, padding: 14 },
});
