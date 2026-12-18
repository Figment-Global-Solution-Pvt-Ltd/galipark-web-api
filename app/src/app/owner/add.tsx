import React, { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { api } from '@/api';
import { useToast } from '@/components/Toast';
import { Button, Chip, Field, Header, Screen, Segmented } from '@/components/ui';
import { rupee } from '@/lib/format';
import { useStore } from '@/store/AppStore';
import { colors, fonts, radius, type } from '@/theme';
import type { VehicleType } from '@/types';

const PRICES = [10, 20, 30, 50];
const HOURS = ['6 AM to 10 PM', '8 AM to 9 PM', 'Open 24 hours'];

export default function OwnerAdd() {
  const toast = useToast();
  const { actions, areas } = useStore();
  const [areaId, setAreaId] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [label, setLabel] = useState('');
  const [vt, setVt] = useState<VehicleType>('car');
  const [price, setPrice] = useState(20);
  const [hours, setHours] = useState(HOURS[1]);
  const [upi, setUpi] = useState('kulkarni@upi');
  const [perDay, setPerDay] = useState(5);
  const [err, setErr] = useState('');

  const monthly = price * perDay * 30;

  const submit = async () => {
    if (busy) return;
    if (!/^[\w.\-]{2,}@[A-Za-z]{2,}$/.test(upi.trim())) {
      setErr('Enter a valid UPI ID, for example name@upi');
      return;
    }
    setBusy(true);
    try {
      const slot = await api.hostCreateSlot({ areaId: areaId ?? areas.find((a) => a.id === 'dharampeth')?.id ?? areas[0]?.id, label: label.trim() || undefined, vehicle: vt, pricePerHour: price, hours, upi: upi.trim() });
      await actions.refresh();
      toast('Space listed. Print the QR and stick it up.');
      router.replace({ pathname: '/owner/qr/[id]', params: { id: slot.id } });
    } catch (e) {
      setErr((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Screen
      header={<Header title="List your space" subtitle="Inside your own property only" />}
      footer={<Button label="List this space" icon="checkmark" onPress={submit} disabled={busy} />}
    >
      <View style={{ paddingHorizontal: 16, gap: 20, paddingTop: 6 }}>
        <View style={{ gap: 8 }}>
          <Text style={type.h3}>Area</Text>
          <View style={styles.wrap}>
            {areas.map((a) => (
              <Chip key={a.id} label={a.name} selected={a.id === (areaId ?? 'dharampeth')} onPress={() => setAreaId(a.id)} />
            ))}
          </View>
        </View>

        <Field label="Bay name or number" value={label} onChangeText={setLabel} placeholder="For example 104" maxLength={8} />

        <View style={{ gap: 8 }}>
          <Text style={type.h3}>Vehicle type</Text>
          <Segmented
            value={vt}
            onChange={setVt}
            options={[
              { key: 'car', label: 'Car', icon: 'car-sport' },
              { key: 'bike', label: 'Bike', icon: 'bicycle' },
            ]}
          />
        </View>

        <View style={{ gap: 8 }}>
          <Text style={type.h3}>Price per hour</Text>
          <View style={styles.wrap}>
            {PRICES.map((p) => (
              <Chip key={p} label={rupee(p)} selected={p === price} onPress={() => setPrice(p)} />
            ))}
          </View>
        </View>

        <View style={{ gap: 8 }}>
          <Text style={type.h3}>Open hours</Text>
          <View style={styles.wrap}>
            {HOURS.map((h) => (
              <Chip key={h} label={h} selected={h === hours} onPress={() => setHours(h)} />
            ))}
          </View>
        </View>

        <Field label="Your UPI ID" value={upi} onChangeText={(v) => { setUpi(v); setErr(''); }} autoCapitalize="none" autoCorrect={false} error={err} hint="Drivers pay you directly through UPI." />

        <View style={styles.estimate}>
          <Text style={[type.h3, { color: '#FFFFFF' }]}>What you could earn</Text>
          <View style={styles.stepRow}>
            <Text style={[type.body, { color: 'rgba(255,255,255,0.8)', flex: 1 }]}>Hours parked per day</Text>
            <Pressable onPress={() => setPerDay((n) => Math.max(1, n - 1))} style={styles.step}>
              <Ionicons name="remove" size={20} color="#FFFFFF" />
            </Pressable>
            <Text style={styles.stepNum}>{perDay}</Text>
            <Pressable onPress={() => setPerDay((n) => Math.min(14, n + 1))} style={styles.step}>
              <Ionicons name="add" size={20} color="#FFFFFF" />
            </Pressable>
          </View>
          <Text style={styles.monthly}>{`${rupee(monthly)} a month`}</Text>
          <Text style={[type.small, { color: 'rgba(255,255,255,0.65)' }]}>An estimate only. Real earnings depend on demand.</Text>
        </View>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  estimate: { backgroundColor: colors.ink, borderRadius: radius.card, padding: 18, gap: 10 },
  stepRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  step: { width: 38, height: 38, borderRadius: 19, backgroundColor: 'rgba(255,255,255,0.16)', alignItems: 'center', justifyContent: 'center' },
  stepNum: { color: '#FFFFFF', fontFamily: fonts.black, fontSize: 20, lineHeight: 28, minWidth: 26, textAlign: 'center' },
  monthly: { color: colors.orange, fontFamily: fonts.black, fontSize: 32, lineHeight: 42, letterSpacing: -0.5 },
});
