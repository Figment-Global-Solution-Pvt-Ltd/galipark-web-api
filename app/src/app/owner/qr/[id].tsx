import React from 'react';
import { Share, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { router, useLocalSearchParams } from 'expo-router';
import QRCode from 'react-native-qrcode-svg';
import { Logo } from '@/components/Logo';
import { Button, Header, Screen } from '@/components/ui';
import { qrValue } from '@/data/seed';
import { rupee } from '@/lib/format';
import { useStore } from '@/store/AppStore';
import { colors, fonts, radius, type } from '@/theme';

export default function OwnerQr() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { slots } = useStore();
  const slot = slots.find((s) => s.id === id);

  return (
    <Screen
      header={<Header title="QR sticker" subtitle={slot ? `Bay ${slot.label}` : ''} />}
      footer={
        <>
          <Button
            label="Share this QR code"
            icon="share-outline"
            onPress={() => Share.share({ message: `GaliPark slot ${id}: ${qrValue(id)}` }).catch(() => {})}
          />
          <Button label="Back to dashboard" variant="ghost" onPress={() => router.replace('/owner')} />
        </>
      }
      contentStyle={{ paddingHorizontal: 16, gap: 16 }}
    >
      <View style={styles.card}>
        <Logo />
        <View style={styles.qrBox}>
          <QRCode value={qrValue(id)} size={220} color={colors.ink} backgroundColor="#FFFFFF" />
        </View>
        <Text style={styles.code}>{id}</Text>
        <Text style={[type.body, { textAlign: 'center' }]}>Scan to park here with GaliPark</Text>
        {slot ? (
          <Text style={[type.h3, { textAlign: 'center' }]}>{slot.pricePerHour > 0 ? `${rupee(slot.pricePerHour)} per hour, ${slot.hours}` : 'Free parking'}</Text>
        ) : null}
      </View>

      <View style={{ gap: 10 }}>
        <Text style={type.h2}>How to put it up</Text>
        {['Print this code on a weatherproof sticker or card.', 'Stick it at the gate or on the wall at the bay, at eye level.', 'Drivers scan it, choose their time, and you see the booking live.'].map((s, i) => (
          <View key={i} style={{ flexDirection: 'row', gap: 10, alignItems: 'flex-start' }}>
            <Ionicons name="checkmark-circle" size={20} color={colors.sign} style={{ marginTop: 1 }} />
            <Text style={[type.body, { flex: 1 }]}>{s}</Text>
          </View>
        ))}
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  card: { backgroundColor: '#FFFFFF', borderRadius: radius.hero, borderWidth: 1, borderColor: colors.line, padding: 22, alignItems: 'center', gap: 14 },
  qrBox: { padding: 14, backgroundColor: '#FFFFFF', borderRadius: radius.card, borderWidth: 2, borderColor: colors.ink },
  code: { fontFamily: fonts.black, fontSize: 24, lineHeight: 32, letterSpacing: 1, color: colors.ink },
});
