import React, { useEffect, useState } from 'react';
import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { rupee } from '@/lib/format';
import { useT } from '@/store/AppStore';
import { colors, radius, type } from '@/theme';
import { Button } from './ui';

const APPS = ['Google Pay', 'PhonePe', 'Paytm', 'BHIM'];

/** Demo only: pretends to open a UPI app. No money moves. */
export function PaySheet({
  visible,
  amount,
  host,
  upi,
  onClose,
  onPaid,
}: {
  visible: boolean;
  amount: number;
  host: string;
  upi: string;
  onClose: () => void;
  onPaid: () => void;
}) {
  const t = useT();
  const [app, setApp] = useState(APPS[0]);
  const [phase, setPhase] = useState<'pick' | 'busy' | 'done'>('pick');

  useEffect(() => {
    if (visible) setPhase('pick');
  }, [visible]);

  const pay = () => {
    setPhase('busy');
    setTimeout(() => {
      setPhase('done');
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
      setTimeout(onPaid, 900);
    }, 1300);
  };

  return (
    <Modal transparent animationType="slide" visible={visible} onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <View style={styles.sheet}>
          {phase === 'done' ? (
            <View style={{ alignItems: 'center', gap: 10, paddingVertical: 24 }}>
              <View style={[styles.circle, { backgroundColor: colors.freeSoft }]}>
                <Ionicons name="checkmark" size={38} color={colors.free} />
              </View>
              <Text style={type.h1}>{t('payDone')}</Text>
              <Text style={type.body}>{`${rupee(amount)} → ${host}`}</Text>
            </View>
          ) : (
            <>
              <View style={styles.top}>
                <Text style={type.h2}>{t('payTitle')}</Text>
                <Pressable onPress={onClose} hitSlop={10}>
                  <Ionicons name="close" size={24} color={colors.ink2} />
                </Pressable>
              </View>
              <View style={styles.amountBox}>
                <Text style={styles.amount}>{rupee(amount)}</Text>
                <Text style={type.body}>{host}</Text>
                <Text style={type.small}>{upi}</Text>
              </View>
              <Text style={type.h3}>{t('payWith')}</Text>
              <View style={styles.apps}>
                {APPS.map((a) => (
                  <Pressable key={a} onPress={() => setApp(a)} style={[styles.app, app === a && styles.appOn]}>
                    <Text style={[styles.appText, app === a && { color: colors.sign }]}>{a}</Text>
                  </Pressable>
                ))}
              </View>
              <Button label={phase === 'busy' ? t('payBusy') : t('payNow', { amt: rupee(amount) })} loading={phase === 'busy'} onPress={pay} />
              <Text style={[type.tiny, { textAlign: 'center' }]}>{t('payDemoNote')}</Text>
            </>
          )}
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: 'rgba(15,27,45,0.55)', justifyContent: 'flex-end' },
  sheet: { backgroundColor: '#FFFFFF', borderTopLeftRadius: radius.hero, borderTopRightRadius: radius.hero, padding: 22, paddingBottom: 32, gap: 14 },
  top: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  amountBox: { backgroundColor: colors.bg, borderRadius: radius.card, padding: 18, alignItems: 'center', gap: 2 },
  amount: { fontSize: 40, lineHeight: 50, color: colors.ink, fontFamily: 'Archivo_800ExtraBold' },
  apps: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  app: { paddingHorizontal: 14, paddingVertical: 10, borderRadius: 12, borderWidth: 1.5, borderColor: colors.line },
  appOn: { borderColor: colors.sign, backgroundColor: colors.signSoft },
  appText: { fontFamily: 'Archivo_600SemiBold', fontSize: 14, lineHeight: 20, color: colors.ink2 },
  circle: { width: 76, height: 76, borderRadius: 38, alignItems: 'center', justifyContent: 'center' },
});
