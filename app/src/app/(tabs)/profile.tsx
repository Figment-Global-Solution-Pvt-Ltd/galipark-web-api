import React from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { VehicleRow } from '@/components/VehicleRow';
import { Button, Chip } from '@/components/ui';
import { MAX_VEHICLES, useStore, useT } from '@/store/AppStore';
import { colors, fonts, radius, type } from '@/theme';
import type { Lang } from '@/types';

const LANGS: { key: Lang; label: string }[] = [
  { key: 'en', label: 'English' },
  { key: 'hi', label: 'हिन्दी' },
  { key: 'mr', label: 'मराठी' },
];

function Tile({ icon, title, body, onPress, tint }: { icon: React.ComponentProps<typeof Ionicons>['name']; title: string; body: string; onPress: () => void; tint?: boolean }) {
  return (
    <Pressable onPress={onPress} style={[styles.tile, tint && { backgroundColor: colors.orangeSoft, borderColor: colors.orangeSoft }]}>
      <View style={[styles.tileIcon, tint && { backgroundColor: colors.orange }]}>
        <Ionicons name={icon} size={22} color={tint ? colors.ink : colors.sign} />
      </View>
      <View style={{ flex: 1, gap: 2 }}>
        <Text style={type.h3}>{title}</Text>
        <Text style={type.small}>{body}</Text>
      </View>
      <Ionicons name="chevron-forward" size={20} color={colors.muted} />
    </Pressable>
  );
}

export default function Profile() {
  const insets = useSafeAreaInsets();
  const t = useT();
  const { vehicles, lang, actions } = useStore();

  return (
    <ScrollView style={{ flex: 1, backgroundColor: colors.bg }} contentContainerStyle={{ paddingBottom: 36 }} showsVerticalScrollIndicator={false}>
      <View style={[styles.top, { paddingTop: insets.top + 16 }]}>
        <View style={styles.avatar}>
          <Ionicons name="person" size={28} color="#FFFFFF" />
        </View>
        <View style={{ flex: 1 }}>
          <Text style={type.h1}>{t('guest')}</Text>
          <Text style={type.small}>{t('noSignIn')}</Text>
        </View>
      </View>

      <View style={styles.sectionHead}>
        <Text style={type.h2}>{t('myVehicles')}</Text>
        <Text style={type.small}>{`${vehicles.length} / ${MAX_VEHICLES}`}</Text>
      </View>
      <View style={{ paddingHorizontal: 16, gap: 10 }}>
        {vehicles.length === 0 ? <Text style={type.body}>{t('noVehicles')}</Text> : null}
        {vehicles.map((v) => (
          <VehicleRow key={v.id} vehicle={v} />
        ))}
        <View style={{ flexDirection: 'row', gap: 10 }}>
          {vehicles.length < MAX_VEHICLES ? (
            <Button label={t('addVehicle')} icon="add" variant="outline" small style={{ flex: 1 }} onPress={() => router.push('/vehicle-add')} />
          ) : null}
          {vehicles.length > 0 ? <Button label={t('manage')} variant="ghost" small style={{ flex: 1 }} onPress={() => router.push('/vehicles')} /> : null}
        </View>
      </View>

      <View style={styles.sectionHead}>
        <Text style={type.h2}>{t('language')}</Text>
      </View>
      <View style={{ flexDirection: 'row', gap: 8, paddingHorizontal: 16 }}>
        {LANGS.map((l) => (
          <Chip key={l.key} label={l.label} selected={lang === l.key} onPress={() => actions.setLang(l.key)} />
        ))}
      </View>

      <View style={{ paddingHorizontal: 16, gap: 10, marginTop: 24 }}>
        <Tile tint icon="car" title={t('standTitle')} body={t('standBody')} onPress={() => router.push('/stand')} />
        <Tile tint icon="cash-outline" title={t('earnTitle')} body={t('earnBody')} onPress={() => router.push('/owner')} />
        <Tile icon="stats-chart" title={t('impactTitle')} body={t('impactBody')} onPress={() => router.push('/impact')} />
        <Tile icon="construct-outline" title={t('demoTitle')} body={t('demoBody')} onPress={() => router.push('/demo')} />
      </View>

      <Text style={[type.tiny, { textAlign: 'center', marginTop: 28 }]}>{t('demoFooter')}</Text>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  top: { flexDirection: 'row', alignItems: 'center', gap: 14, paddingHorizontal: 16 },
  avatar: { width: 60, height: 60, borderRadius: 30, backgroundColor: colors.sign, alignItems: 'center', justifyContent: 'center' },
  sectionHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 16, marginTop: 26, marginBottom: 10 },
  tile: { flexDirection: 'row', alignItems: 'center', gap: 14, backgroundColor: '#FFFFFF', borderRadius: radius.card, borderWidth: 1, borderColor: colors.line, padding: 14 },
  tileIcon: { width: 44, height: 44, borderRadius: 14, backgroundColor: colors.signSoft, alignItems: 'center', justifyContent: 'center' },
});
