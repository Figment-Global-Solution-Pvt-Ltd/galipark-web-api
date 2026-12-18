import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { plateFormat, plateMask } from '@/lib/format';
import { colors, fonts } from '@/theme';

/** A number plate: white plate, dark border, small blue "IND" strip. */
export function Plate({
  number,
  masked,
  size = 'md',
}: {
  number: string;
  masked?: boolean;
  size?: 'sm' | 'md' | 'lg';
}) {
  const text = number ? (masked ? plateMask(number) : plateFormat(number)) : 'MH 31 AB 1234';
  const dim = { sm: { h: 30, f: 14, s: 16 }, md: { h: 40, f: 19, s: 20 }, lg: { h: 54, f: 27, s: 28 } }[size];
  return (
    <View style={[styles.plate, { height: dim.h, opacity: number ? 1 : 0.35 }]}>
      <View style={[styles.strip, { width: dim.s }]}>
        <Text style={[styles.ind, { fontSize: size === 'sm' ? 6 : 7 }]}>IND</Text>
      </View>
      <Text style={[styles.text, { fontSize: dim.f, lineHeight: dim.f + 6 }]} numberOfLines={1}>
        {text}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  plate: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    backgroundColor: '#FFFFFF',
    borderWidth: 2,
    borderColor: colors.ink,
    borderRadius: 7,
    overflow: 'hidden',
    paddingRight: 10,
  },
  strip: { alignSelf: 'stretch', backgroundColor: colors.sign, alignItems: 'center', justifyContent: 'flex-end', paddingBottom: 3 },
  ind: { color: '#FFFFFF', fontFamily: fonts.bold },
  text: { fontFamily: fonts.black, color: colors.ink, letterSpacing: 1.5, marginLeft: 8 },
});
