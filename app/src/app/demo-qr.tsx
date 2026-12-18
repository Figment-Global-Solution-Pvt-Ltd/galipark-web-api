import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import QRCode from 'react-native-qrcode-svg';
import { Header, Screen } from '@/components/ui';
import { DEMO_QRS, qrValue } from '@/data/seed';
import { colors, fonts, radius, type } from '@/theme';

export default function DemoQr() {
  return (
    <Screen header={<Header title="Demo QR codes" subtitle="Open on another phone or laptop, then scan" />} contentStyle={{ paddingHorizontal: 16, gap: 16 }}>
      {DEMO_QRS.map((q) => (
        <View key={q.code} style={styles.card}>
          <View style={styles.qr}>
            <QRCode value={qrValue(q.code)} size={170} color={colors.ink} backgroundColor="#FFFFFF" />
          </View>
          <View style={{ alignItems: 'center', gap: 4 }}>
            <Text style={styles.code}>{q.code}</Text>
            <Text style={type.h3}>{q.title}</Text>
            <Text style={[type.small, { textAlign: 'center' }]}>{q.note}</Text>
          </View>
        </View>
      ))}
    </Screen>
  );
}

const styles = StyleSheet.create({
  card: { backgroundColor: '#FFFFFF', borderRadius: radius.card, borderWidth: 1, borderColor: colors.line, padding: 18, alignItems: 'center', gap: 14 },
  qr: { padding: 12, borderRadius: 14, borderWidth: 2, borderColor: colors.ink },
  code: { fontFamily: fonts.black, fontSize: 22, lineHeight: 30, letterSpacing: 1, color: colors.ink },
});
