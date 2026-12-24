import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Image, Linking, PermissionsAndroid, Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import { router } from 'expo-router';
import MapView, { Marker, Region } from 'react-native-maps';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { api, type LaneSurvey } from '@/api';
import { apiBase } from '@/api/client';
import { LaneDiagram } from '@/components/LaneDiagram';
import { SlotRow } from '@/components/SlotRow';
import { Chip, Segmented } from '@/components/ui';
import { distanceM, navigateUrl, prettyDistance, satelliteTileUrl, streetViewUrl, walkMinutes } from '@/lib/geo';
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
  const [satellite, setSatellite] = useState(false);
  const [locOn, setLocOn] = useState(false);
  const [me, setMe] = useState<{ latitude: number; longitude: number } | null>(null);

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

  /** Asks for location permission (Android asks in the app, iOS asks when the map starts showing the position), then centres on you. */
  const nearMe = async () => {
    if (Platform.OS === 'android') {
      const r = await PermissionsAndroid.request(PermissionsAndroid.PERMISSIONS.ACCESS_FINE_LOCATION);
      if (r !== PermissionsAndroid.RESULTS.GRANTED) return;
    }
    setLocOn(true);
    if (me) mapRef.current?.animateToRegion({ ...me, latitudeDelta: 0.008, longitudeDelta: 0.008 }, 500);
  };
  const distanceTo = (lane: Lane) => (me ? distanceM(me.latitude, me.longitude, lane.lat, lane.lng) : null);
  const metres = selected ? distanceTo(selected.lane) : null;

  // what the team found when they walked this lane (only lanes that were surveyed)
  const [survey, setSurvey] = useState<LaneSurvey | null>(null);
  const surveyedId = selected?.lane.surveyed ? selected.lane.id : null;
  useEffect(() => {
    let live = true;
    setSurvey(null);
    if (surveyedId) api.laneSurvey(surveyedId).then((s) => live && setSurvey(s)).catch(() => {});
    return () => {
      live = false;
    };
  }, [surveyedId]);
  const photo = survey?.photos[0];

  const goArea = (id: AreaId) => {
    setAreaId(id);
    const a = areas.find((x) => x.id === id);
    if (!a) return;
    mapRef.current?.animateToRegion({ latitude: a.lat, longitude: a.lng, latitudeDelta: 0.012, longitudeDelta: 0.012 }, 500);
  };

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <MapView ref={mapRef} style={StyleSheet.absoluteFill} initialRegion={NAGPUR} toolbarEnabled={false} mapType={satellite ? 'hybrid' : 'standard'} showsUserLocation={locOn} showsMyLocationButton={false}
        onUserLocationChange={(e) => {
          const c = e.nativeEvent.coordinate;
          if (!c) return;
          setMe((prev) => {
            if (!prev) mapRef.current?.animateToRegion({ latitude: c.latitude, longitude: c.longitude, latitudeDelta: 0.008, longitudeDelta: 0.008 }, 500);
            return { latitude: c.latitude, longitude: c.longitude };
          });
        }}
        onPress={() => setLaneId(null)}>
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
          <View style={{ flexDirection: 'row', gap: 8, paddingTop: 10 }}>
            <Pressable onPress={nearMe} style={styles.tool}>
              <Ionicons name="locate" size={16} color={colors.sign} />
              <Text style={styles.toolText}>Near me</Text>
            </Pressable>
            <Pressable onPress={() => setSatellite((v) => !v)} style={[styles.tool, satellite && { backgroundColor: colors.sign }]}>
              <Ionicons name="earth" size={16} color={satellite ? '#FFFFFF' : colors.sign} />
              <Text style={[styles.toolText, satellite && { color: '#FFFFFF' }]}>Satellite</Text>
            </Pressable>
          </View>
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
            <Text style={type.small}>{`${selected.lane.hint}${metres !== null ? ` · ${prettyDistance(metres)} · ${walkMinutes(metres)} min walk` : ''}`}</Text>
          </View>
          <View style={{ flexDirection: 'row', gap: 10, paddingHorizontal: 16, paddingTop: 10 }}>
            <Image source={{ uri: photo ? `${apiBase()}/api/photos/${photo.id}` : satelliteTileUrl(selected.lane.lat, selected.lane.lng) }} style={styles.photo} resizeMode="cover" accessibilityLabel="Satellite view of the lane" />
            <View style={{ flex: 1, gap: 8, justifyContent: 'center' }}>
              <Pressable style={styles.link} onPress={() => Linking.openURL(navigateUrl(selected.lane.lat, selected.lane.lng))}>
                <Ionicons name="navigate" size={16} color={colors.sign} />
                <Text style={styles.toolText}>Navigate</Text>
              </Pressable>
              <Pressable style={styles.link} onPress={() => Linking.openURL(streetViewUrl(selected.lane.lat, selected.lane.lng))}>
                <Ionicons name="eye" size={16} color={colors.sign} />
                <Text style={styles.toolText}>Street View</Text>
              </Pressable>
            </View>
          </View>
          {survey?.survey ? (
            <View style={styles.verified}>
              <Ionicons name="shield-checkmark" size={16} color={colors.free} />
              <Text style={styles.verifiedText}>
                {`Field verified ${new Date(survey.survey.surveyedAt).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })}`}
                {survey.survey.widthM ? ` · ${survey.survey.widthM} m wide` : ''}
                {survey.survey.lit === 'yes' ? ' · lit at night' : ''}
              </Text>
            </View>
          ) : null}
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
  tool: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 12, height: 36, borderRadius: 999, backgroundColor: colors.signSoft },
  toolText: { fontFamily: fonts.bold, fontSize: 13, lineHeight: 18, color: colors.sign },
  photo: { width: 120, height: 84, borderRadius: 12, backgroundColor: colors.line },
  link: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 12, height: 36, borderRadius: 12, backgroundColor: colors.signSoft },
  verified: { flexDirection: 'row', alignItems: 'center', gap: 6, marginHorizontal: 16, marginTop: 10, paddingHorizontal: 10, paddingVertical: 6, borderRadius: 10, backgroundColor: colors.freeSoft, alignSelf: 'flex-start' },
  verifiedText: { fontFamily: fonts.bold, fontSize: 12, lineHeight: 16, color: colors.free },
  bubble: { flexDirection: 'row', alignItems: 'center', gap: 5, paddingHorizontal: 10, paddingVertical: 6, borderRadius: 999, borderWidth: 2, borderColor: '#FFFFFF' },
  bubbleText: { color: '#FFFFFF', fontFamily: fonts.black, fontSize: 15, lineHeight: 20 },
  tip: { width: 0, height: 0, borderLeftWidth: 6, borderRightWidth: 6, borderTopWidth: 8, borderLeftColor: 'transparent', borderRightColor: 'transparent', marginTop: -1 },
  panel: { position: 'absolute', left: 0, right: 0, bottom: 0, backgroundColor: colors.bg, borderTopLeftRadius: radius.hero, borderTopRightRadius: radius.hero, paddingTop: 8, ...shadow },
  grab: { alignSelf: 'center', width: 40, height: 4, borderRadius: 2, backgroundColor: colors.line, marginBottom: 12 },
});
