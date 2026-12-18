import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import { router } from 'expo-router';
import MapView, { Marker, Region } from 'react-native-maps';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { LaneDiagram } from '@/components/LaneDiagram';
import { SlotRow } from '@/components/SlotRow';
import { Chip, Segmented } from '@/components/ui';
import { useSlotState, useStore, useT } from '@/store/AppStore';
import { colors, fonts, radius, shadow, type } from '@/theme';
import type { AreaId, Lane, VehicleType } from '@/types';

const NAGPUR: Region = { latitude: 21.1458, longitude: 79.0768, latitudeDelta: 0.07, longitudeDelta: 0.07 };

function LaneMarker({ lane, free, vt, selected, onPress }: { lane: Lane; free: number; vt: VehicleType; selected: boolean; onPress: () => void }) {
  const [track, setTrack] = useState(true);
  useEffect(() => {
    setTrack(true);
    const id = setTimeout(() => setTrack(false), 700);
    return () => clearTimeout(id);
  }, [free, selected, vt]);
  const bg = free > 0 ? colors.free : colors.busy;
  return (
    <Marker coordinate={{ latitude: lane.lat, longitude: lane.lng }} onPress={onPress} tracksViewChanges={track} anchor={{ x: 0.5, y: 1 }}>
      <View style={{ alignItems: 'center' }}>
        <View style={[styles.bubble, { backgroundColor: bg }, selected && { borderColor: colors.ink, transform: [{ scale: 1.12 }] }]}>
          {vt === 'car' ? (
            <Ionicons name="car-sport" size={16} color="#FFFFFF" />
          ) : (
            <MaterialCommunityIcons name="motorbike" size={16} color="#FFFFFF" />
          )}
          <Text style={styles.bubbleText}>{free}</Text>
        </View>
        <View style={[styles.tip, { borderTopColor: bg }]} />
      </View>
    </Marker>
  );
}

export default function MapScreen() {
  const insets = useSafeAreaInsets();
  const t = useT();
  const { slots, areas, lanes } = useStore();
  const stateOf = useSlotState();
  const mapRef = useRef<MapView>(null);
  const [vt, setVt] = useState<VehicleType>('car');
  const [laneId, setLaneId] = useState<string | null>(null);
  const [areaId, setAreaId] = useState<AreaId | null>(null);

  const laneInfo = useMemo(
    () =>
      lanes.map((lane) => {
        const bays = slots.filter((s) => s.laneId === lane.id);
        const mineBays = bays.filter((s) => s.vehicle === vt);
        const free = mineBays.filter((s) => stateOf(s).status === 'free').length;
        return { lane, bays, free };
      }),
    [lanes, slots, vt, stateOf],
  );
  const selected = laneInfo.find((l) => l.lane.id === laneId);

  const goArea = (id: AreaId) => {
    setAreaId(id);
    const a = areas.find((x) => x.id === id);
    if (!a) return;
    mapRef.current?.animateToRegion({ latitude: a.lat, longitude: a.lng, latitudeDelta: 0.012, longitudeDelta: 0.012 }, 500);
  };

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <MapView ref={mapRef} style={StyleSheet.absoluteFill} initialRegion={NAGPUR} toolbarEnabled={false} onPress={() => setLaneId(null)}>
        {laneInfo.map(({ lane, free }) => (
          <LaneMarker key={lane.id} lane={lane} free={free} vt={vt} selected={lane.id === laneId} onPress={() => setLaneId(lane.id)} />
        ))}
      </MapView>

      <View style={[styles.top, { paddingTop: insets.top + 10 }]} pointerEvents="box-none">
        <View style={styles.topCard}>
          <Segmented
            value={vt}
            onChange={setVt}
            options={[
              { key: 'car', label: t('car'), icon: 'car-sport' },
              { key: 'bike', label: t('bike'), icon: 'bicycle' },
            ]}
          />
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, paddingTop: 10 }}>
            {areas.map((a) => (
              <Chip key={a.id} label={a.name} selected={areaId === a.id} onPress={() => goArea(a.id)} />
            ))}
          </ScrollView>
        </View>
      </View>

      {selected ? (
        <View style={[styles.panel, { paddingBottom: 12 }]}>
          <View style={styles.grab} />
          <View style={{ paddingHorizontal: 16, gap: 2 }}>
            <Text style={type.h2}>{`${selected.lane.name}, ${areas.find((a) => a.id === selected.lane.areaId)?.name}`}</Text>
            <Text style={type.small}>{selected.lane.hint}</Text>
          </View>
          <View style={{ padding: 16 }}>
            <LaneDiagram bays={selected.bays} stateOf={stateOf} onPressBay={(b) => router.push({ pathname: '/slot/[id]', params: { id: b.id } })} />
          </View>
          {selected.bays
            .filter((b) => b.vehicle === vt && stateOf(b).status === 'free')
            .slice(0, 2)
            .map((b) => (
              <SlotRow key={b.id} slot={b} state={stateOf(b)} onPress={() => router.push({ pathname: '/slot/[id]', params: { id: b.id } })} />
            ))}
          {selected.free === 0 ? <Text style={[type.small, { paddingHorizontal: 16, paddingBottom: 6 }]}>{t('laneFull')}</Text> : null}
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  top: { position: 'absolute', left: 0, right: 0, top: 0, paddingHorizontal: 12 },
  topCard: { backgroundColor: '#FFFFFF', borderRadius: radius.card, padding: 10, ...shadow },
  bubble: { flexDirection: 'row', alignItems: 'center', gap: 5, paddingHorizontal: 10, paddingVertical: 6, borderRadius: 999, borderWidth: 2, borderColor: '#FFFFFF' },
  bubbleText: { color: '#FFFFFF', fontFamily: fonts.black, fontSize: 15, lineHeight: 20 },
  tip: { width: 0, height: 0, borderLeftWidth: 6, borderRightWidth: 6, borderTopWidth: 8, borderLeftColor: 'transparent', borderRightColor: 'transparent', marginTop: -1 },
  panel: { position: 'absolute', left: 0, right: 0, bottom: 0, backgroundColor: colors.bg, borderTopLeftRadius: radius.hero, borderTopRightRadius: radius.hero, paddingTop: 8, ...shadow },
  grab: { alignSelf: 'center', width: 40, height: 4, borderRadius: 2, backgroundColor: colors.line, marginBottom: 12 },
});
