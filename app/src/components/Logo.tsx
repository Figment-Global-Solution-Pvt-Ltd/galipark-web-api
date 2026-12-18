import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { colors, fonts } from '@/theme';

/** Parking-sign "P" mark with the wordmark. */
export function Logo({ onDark, size = 34 }: { onDark?: boolean; size?: number }) {
  return (
    <View style={styles.row}>
      <View style={[styles.mark, { width: size, height: size, borderRadius: size * 0.28, backgroundColor: onDark ? '#FFFFFF' : colors.sign }]}>
        <Text style={[styles.p, { fontSize: size * 0.62, lineHeight: size * 0.85, color: onDark ? colors.sign : '#FFFFFF' }]}>P</Text>
        <View style={[styles.dot, { backgroundColor: colors.orange, width: size * 0.2, height: size * 0.2, borderRadius: size * 0.1 }]} />
      </View>
      <Text style={[styles.word, { color: onDark ? '#FFFFFF' : colors.ink, fontSize: size * 0.56, lineHeight: size * 0.8 }]}>GaliPark</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  mark: { alignItems: 'center', justifyContent: 'center' },
  p: { fontFamily: fonts.black },
  dot: { position: 'absolute', right: -3, top: -3 },
  word: { fontFamily: fonts.black, letterSpacing: -0.3 },
});
