import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import { tone } from '@/lib/status';
import { colors, fonts } from '@/theme';
import type { Slot, SlotState } from '@/types';

/**
 * The signature visual of the app: a lane seen from above.
 * Bays sit along the kerb and light up green / amber / red as drivers scan in and out.
 */
export function LaneDiagram({
  title,
  bays,
  stateOf,
  highlightId,
  onPressBay,
}: {
  title?: string;
  bays: Slot[];
  stateOf: (s: Slot) => SlotState;
  highlightId?: string;
  onPressBay?: (s: Slot) => void;
}) {
  return (
    <View style={styles.road}>
      {title ? <Text style={styles.title}>{title}</Text> : null}
      <View style={styles.row}>
        {bays.map((b) => {
          const st = stateOf(b);
          const m = tone(st.status);
          const on = b.id === highlightId;
          return (
            <Pressable key={b.id} onPress={() => onPressBay?.(b)} style={styles.bayWrap}>
              <View style={[styles.bay, { backgroundColor: m.bg, borderColor: on ? '#FFFFFF' : m.fg, borderWidth: on ? 3 : 2 }]}>
                {b.vehicle === 'car' ? (
                  <Ionicons name="car-sport" size={22} color={m.fg} />
                ) : (
                  <MaterialCommunityIcons name="motorbike" size={22} color={m.fg} />
                )}
              </View>
              <Text style={[styles.label, on && { color: '#FFFFFF', fontFamily: fonts.black }]}>{b.label}</Text>
              {on ? <Ionicons name="caret-up" size={14} color="#FFFFFF" style={{ marginTop: -2 }} /> : <View style={{ height: 12 }} />}
            </Pressable>
          );
        })}
      </View>
      <View style={styles.dashes}>
        {Array.from({ length: 14 }).map((_, i) => (
          <View key={i} style={styles.dash} />
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  road: { backgroundColor: colors.road, borderRadius: 18, paddingTop: 12, paddingBottom: 12, paddingHorizontal: 10 },
  title: { color: 'rgba(255,255,255,0.75)', fontFamily: fonts.semi, fontSize: 12, lineHeight: 18, marginBottom: 8, marginLeft: 4 },
  row: { flexDirection: 'row', justifyContent: 'center', gap: 6 },
  bayWrap: { flex: 1, maxWidth: 84, alignItems: 'center' },
  bay: { width: '100%', height: 58, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  label: { color: 'rgba(255,255,255,0.7)', fontFamily: fonts.semi, fontSize: 11, lineHeight: 16, marginTop: 4 },
  dashes: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 6, paddingHorizontal: 4 },
  dash: { width: 12, height: 3, borderRadius: 2, backgroundColor: colors.roadLine, opacity: 0.85 },
});
