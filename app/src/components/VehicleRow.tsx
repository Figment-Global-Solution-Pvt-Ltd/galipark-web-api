import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { colors, radius, type } from '@/theme';
import type { Vehicle } from '@/types';
import { Plate } from './Plate';
import { VehicleIcon } from './SlotRow';

export function VehicleRow({
  vehicle,
  selected,
  disabled,
  note,
  onPress,
  right,
}: {
  vehicle: Vehicle;
  selected?: boolean;
  disabled?: boolean;
  note?: string;
  onPress?: () => void;
  right?: React.ReactNode;
}) {
  return (
    <Pressable
      onPress={disabled ? undefined : onPress}
      style={[
        styles.row,
        selected && { borderColor: colors.sign, backgroundColor: colors.signSoft },
        disabled && { opacity: 0.5 },
      ]}
    >
      <View style={styles.icon}>
        <VehicleIcon type={vehicle.type} size={22} color={colors.ink} />
      </View>
      <View style={{ flex: 1, gap: 5 }}>
        <Plate number={vehicle.number} size="sm" />
        <Text style={type.small} numberOfLines={1}>
          {note ?? vehicle.nickname}
        </Text>
      </View>
      {right ?? (selected ? <Ionicons name="checkmark-circle" size={24} color={colors.sign} /> : null)}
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
    borderWidth: 1.5,
    borderColor: colors.line,
    padding: 12,
  },
  icon: { width: 42, height: 42, borderRadius: 12, backgroundColor: colors.bg, alignItems: 'center', justifyContent: 'center' },
});
