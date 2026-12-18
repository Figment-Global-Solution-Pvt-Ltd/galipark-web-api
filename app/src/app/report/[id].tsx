import React, { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { router, useLocalSearchParams } from 'expo-router';
import { useToast } from '@/components/Toast';
import { Button, Header, Screen } from '@/components/ui';
import { useStore, useT } from '@/store/AppStore';
import type { Key } from '@/i18n';
import { colors, radius, type } from '@/theme';

const REASONS: { key: string; label: Key; occupied?: boolean }[] = [
  { key: 'occupied', label: 'repOccupied', occupied: true },
  { key: 'blocked', label: 'repBlocked' },
  { key: 'sign', label: 'repSign' },
  { key: 'overstay', label: 'repOverstay' },
  { key: 'other', label: 'repOther' },
];

export default function Report() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const t = useT();
  const toast = useToast();
  const { slots, actions } = useStore();
  const slot = slots.find((s) => s.id === id);
  const [reason, setReason] = useState<string>('occupied');

  const submit = async () => {
    const ok = await actions.reportSlot(id, reason);
    if (!ok) return;
    toast(t('reportThanks'));
    router.back();
  };

  return (
    <Screen
      header={<Header compact title={t('report')} subtitle={slot ? t('bay', { n: slot.label }) : ''} />}
      footer={<Button label={t('sendReport')} icon="send" onPress={submit} />}
    >
      <View style={{ paddingHorizontal: 16, gap: 10, paddingTop: 6 }}>
        <Text style={type.body}>{t('reportBody')}</Text>
        {REASONS.map((r) => {
          const on = r.key === reason;
          return (
            <Pressable key={r.key} onPress={() => setReason(r.key)} style={[styles.row, on && styles.rowOn]}>
              <Text style={[type.h3, { flex: 1 }]}>{t(r.label)}</Text>
              <Ionicons name={on ? 'radio-button-on' : 'radio-button-off'} size={24} color={on ? colors.sign : colors.line} />
            </Pressable>
          );
        })}
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: '#FFFFFF', borderRadius: radius.row, borderWidth: 1.5, borderColor: colors.line, padding: 16 },
  rowOn: { borderColor: colors.sign, backgroundColor: colors.signSoft },
});
