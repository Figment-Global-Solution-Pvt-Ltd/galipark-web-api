import React, { useEffect } from 'react';
import { Modal, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { router } from 'expo-router';
import { warnMs } from '@/lib/notifications';
import { inMinutes } from '@/lib/format';
import { useNow, useStore, useT } from '@/store/AppStore';
import { colors, radius, type } from '@/theme';
import { Plate } from './Plate';
import { Button } from './ui';

/** Watches active sessions and raises the in-app "time almost up" and "time over" prompts. */
export function SessionWatcher() {
  const { mine, actions } = useStore();
  const now = useNow();
  useEffect(() => {
    for (const s of mine) {
      if (s.status !== 'active') continue;
      if (!s.expired && now >= s.endsAt) {
        actions.flag(s.id, 'expired');
        return;
      }
      if (!s.warned && !s.expired && now >= s.endsAt - warnMs(s)) {
        actions.flag(s.id, 'warn');
        return;
      }
    }
  }, [now, mine, actions]);
  return null;
}

export function AlertSheet() {
  const { alert, mine, slots, actions } = useStore();
  const now = useNow();
  const t = useT();
  const session = alert ? mine.find((m) => m.id === alert.sessionId && m.status === 'active') : undefined;
  const slot = session ? slots.find((s) => s.id === session.slotId) : undefined;
  const visible = !!(alert && session && slot);

  useEffect(() => {
    if (visible) Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning).catch(() => {});
  }, [visible, alert?.kind]);

  if (!visible || !session || !slot || !alert) return null;
  const expired = alert.kind === 'expired';
  const accent = expired ? colors.busy : colors.soon;
  const left = inMinutes(session.endsAt - now);

  return (
    <Modal transparent animationType="slide" visible onRequestClose={actions.dismissAlert}>
      <View style={styles.backdrop}>
        <View style={styles.sheet}>
          <View style={[styles.badge, { backgroundColor: expired ? colors.busySoft : colors.soonSoft }]}>
            <Ionicons name={expired ? 'alarm' : 'hourglass'} size={30} color={accent} />
          </View>
          <Text style={[type.h1, { textAlign: 'center' }]}>{expired ? t('alertEndTitle') : t('alertWarnTitle')}</Text>
          <Text style={[type.body, { textAlign: 'center' }]}>
            {expired ? t('alertEndBody', { bay: slot.label }) : t('alertWarnBody', { bay: slot.label, n: left })}
          </Text>
          <Plate number={session.plate} />
          <View style={{ alignSelf: 'stretch', gap: 10, marginTop: 8 }}>
            <Button
              label={t('extendBy', { n: 30 })}
              icon="add-circle"
              onPress={() => actions.extendSession(session.id, 30)}
            />
            <Button
              label={t('imLeaving')}
              variant="outline"
              icon="exit-outline"
              onPress={() => {
                actions.endSession(session.id);
                router.push({ pathname: '/summary/[id]', params: { id: session.id } });
              }}
            />
            <Button label={t('later')} variant="ghost" onPress={actions.dismissAlert} />
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: 'rgba(15,27,45,0.55)', justifyContent: 'flex-end' },
  sheet: {
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: radius.hero,
    borderTopRightRadius: radius.hero,
    padding: 24,
    paddingBottom: 34,
    alignItems: 'center',
    gap: 12,
  },
  badge: { width: 64, height: 64, borderRadius: 32, alignItems: 'center', justifyContent: 'center' },
});
