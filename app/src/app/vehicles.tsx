import React from 'react';
import { Alert, Pressable, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { VehicleRow } from '@/components/VehicleRow';
import { useToast } from '@/components/Toast';
import { Button, EmptyState, Header, Screen } from '@/components/ui';
import { MAX_VEHICLES, useStore, useT } from '@/store/AppStore';
import { colors } from '@/theme';

export default function Vehicles() {
  const t = useT();
  const toast = useToast();
  const { vehicles, mine, actions } = useStore();

  const remove = (id: string, number: string) => {
    if (mine.some((m) => m.status === 'active' && m.vehicleId === id)) {
      toast(t('cantRemoveParked'), 'warn');
      return;
    }
    Alert.alert(t('removeTitle'), number, [
      { text: t('cancel'), style: 'cancel' },
      {
        text: t('remove'),
        style: 'destructive',
        onPress: () => {
          actions.removeVehicle(id);
          toast(t('removed'));
        },
      },
    ]);
  };

  return (
    <Screen
      header={<Header title={t('myVehicles')} subtitle={`${vehicles.length} / ${MAX_VEHICLES}`} />}
      footer={
        vehicles.length < MAX_VEHICLES ? (
          <Button label={t('addVehicle')} icon="add" onPress={() => router.push('/vehicle-add')} />
        ) : undefined
      }
    >
      <View style={{ paddingHorizontal: 16, gap: 10, paddingTop: 6 }}>
        {vehicles.length === 0 ? <EmptyState icon="car-outline" title={t('noVehicles')} body={t('addFirstSub')} /> : null}
        {vehicles.map((v) => (
          <VehicleRow
            key={v.id}
            vehicle={v}
            right={
              <Pressable onPress={() => remove(v.id, v.number)} hitSlop={10}>
                <Ionicons name="trash-outline" size={22} color={colors.busy} />
              </Pressable>
            }
          />
        ))}
      </View>
    </Screen>
  );
}
