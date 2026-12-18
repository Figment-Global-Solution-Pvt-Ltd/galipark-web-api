import React, { useState } from 'react';
import { View } from 'react-native';
import { router } from 'expo-router';
import { Plate } from '@/components/Plate';
import { useToast } from '@/components/Toast';
import { Button, Field, Header, Screen, Segmented } from '@/components/ui';
import { normPlate, validPlate } from '@/lib/format';
import { MAX_VEHICLES, useStore, useT } from '@/store/AppStore';
import type { VehicleType } from '@/types';

export default function VehicleAdd() {
  const t = useT();
  const toast = useToast();
  const { vehicles, actions } = useStore();
  const [num, setNum] = useState('');
  const [nick, setNick] = useState('');
  const [vt, setVt] = useState<VehicleType>('car');
  const [err, setErr] = useState('');

  const save = async () => {
    const n = normPlate(num);
    if (!validPlate(n)) {
      setErr(t('plateInvalid'));
      return;
    }
    const r = await actions.addVehicle({ number: n, nickname: nick.trim() || (vt === 'car' ? t('car') : t('bike')), type: vt });
    if (!r.ok) {
      if (r.error !== 'other') setErr(r.error === 'dup' ? t('plateDuplicate') : t('maxVehicles', { n: MAX_VEHICLES }));
      return;
    }
    toast(t('vehicleSaved'));
    router.back();
  };

  return (
    <Screen
      header={<Header compact title={t('addVehicle')} subtitle={`${vehicles.length} / ${MAX_VEHICLES}`} />}
      footer={<Button label={t('saveVehicle')} icon="checkmark" onPress={save} disabled={num.length < 6} />}
    >
      <View style={{ paddingHorizontal: 16, gap: 18, paddingTop: 8 }}>
        <Plate number={normPlate(num)} size="lg" />
        <Segmented
          value={vt}
          onChange={setVt}
          options={[
            { key: 'car', label: t('car'), icon: 'car-sport' },
            { key: 'bike', label: t('bike'), icon: 'bicycle' },
          ]}
        />
        <Field
          label={t('vehicleNumber')}
          value={num}
          onChangeText={(v) => {
            setNum(v.toUpperCase());
            setErr('');
          }}
          autoCapitalize="characters"
          autoCorrect={false}
          maxLength={13}
          placeholder="MH31AB1234"
          error={err}
          hint={t('plateHint')}
        />
        <Field label={t('nickname')} value={nick} onChangeText={setNick} placeholder={t('nicknameHint')} maxLength={16} />
      </View>
    </Screen>
  );
}
