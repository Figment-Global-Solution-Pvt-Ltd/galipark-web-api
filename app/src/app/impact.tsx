import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Plate } from '@/components/Plate';
import { Header, Screen, SectionTitle } from '@/components/ui';
import { GRACE_MS } from '@/lib/status';
import { useNow, useStore } from '@/store/AppStore';
import { colors, fonts, radius, type } from '@/theme';

// Sample numbers for the demo. In a real pilot these come from the same scans drivers already make.
const HOURS = [
  { h: '9 AM', before: 38, after: 31 },
  { h: '12 PM', before: 52, after: 34 },
  { h: '3 PM', before: 47, after: 30 },
  { h: '6 PM', before: 61, after: 37 },
];

function Kpi({ icon, value, label, note, good }: { icon: React.ComponentProps<typeof Ionicons>['name']; value: string; label: string; note: string; good?: boolean }) {
  return (
    <View style={styles.kpi}>
      <Ionicons name={icon} size={20} color={colors.sign} />
      <Text style={styles.kpiNum}>{value}</Text>
      <Text style={type.h3}>{label}</Text>
      <Text style={[type.small, good && { color: colors.free, fontFamily: fonts.bold }]}>{note}</Text>
    </View>
  );
}

export default function Impact() {
  const now = useNow();
  const { mine, others, slots, lanes } = useStore();
  const all = [...mine, ...others].filter((s) => s.status === 'active');
  const over = all.filter((s) => now >= s.endsAt + GRACE_MS);

  return (
    <Screen header={<Header title="City impact" subtitle="What NMC and traffic police would see" />}>
      <View style={styles.banner}>
        <Ionicons name="flask" size={20} color={colors.soon} />
        <Text style={[type.body, { flex: 1 }]}>Sample data from a simulated pilot. Real numbers would come from drivers scanning in and out.</Text>
      </View>

      <View style={styles.grid}>
        <Kpi icon="timer-outline" value="6 min" label="Time to find parking" note="Down from 14 min" good />
        <Kpi icon="car-outline" value="-32%" label="Cars on the main road kerb" note="At peak hours" good />
        <Kpi icon="speedometer-outline" value="58%" label="Lane slots in use" note="Up from 9% before" good />
        <Kpi icon="people-outline" value={`${all.length}`} label="Parked right now" note="Live in this demo" />
      </View>

      <SectionTitle title="Cars parked on the main road" />
      <View style={styles.chart}>
        {HOURS.map((r) => (
          <View key={r.h} style={{ gap: 6 }}>
            <Text style={type.h3}>{r.h}</Text>
            <View style={styles.barRow}>
              <View style={[styles.bar, { width: `${(r.before / 70) * 55}%`, backgroundColor: colors.line }]} />
              <Text style={type.small}>{`${r.before} before`}</Text>
            </View>
            <View style={styles.barRow}>
              <View style={[styles.bar, { width: `${(r.after / 70) * 55}%`, backgroundColor: colors.sign }]} />
              <Text style={[type.small, { color: colors.sign, fontFamily: fonts.bold }]}>{`${r.after} with GaliPark`}</Text>
            </View>
          </View>
        ))}
      </View>

      <SectionTitle title="Overstays to follow up" />
      <View style={{ paddingHorizontal: 16, gap: 10 }}>
        {over.length === 0 ? <Text style={type.body}>No vehicle is past its time right now.</Text> : null}
        {over.map((s) => {
          const slot = slots.find((x) => x.id === s.slotId);
          const lane = lanes.find((l) => l.id === slot?.laneId);
          const mins = Math.round((now - s.endsAt) / 60000);
          return (
            <View key={s.id} style={styles.over}>
              <View style={{ flex: 1, gap: 5 }}>
                <Plate number={s.plate} masked size="sm" />
                <Text style={type.small}>{`Bay ${slot?.label ?? ''}, ${lane?.name ?? ''}`}</Text>
              </View>
              <Text style={[type.h3, { color: colors.over }]}>{`${mins} min over`}</Text>
            </View>
          );
        })}
      </View>

      <SectionTitle title="How we measure" />
      <View style={{ paddingHorizontal: 16, gap: 10 }}>
        {[
          'Search time: from opening the app to scanning a slot.',
          'Kerb count: cars parked on the main road, counted at fixed points before and during the pilot.',
          'Lane use: booked hours divided by available hours.',
        ].map((s) => (
          <View key={s} style={{ flexDirection: 'row', gap: 10 }}>
            <Ionicons name="checkmark-circle" size={20} color={colors.sign} style={{ marginTop: 1 }} />
            <Text style={[type.body, { flex: 1 }]}>{s}</Text>
          </View>
        ))}
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  banner: { flexDirection: 'row', gap: 10, marginHorizontal: 16, backgroundColor: colors.soonSoft, borderRadius: radius.row, padding: 14 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, paddingHorizontal: 16, marginTop: 14 },
  kpi: { width: '48%', flexGrow: 1, backgroundColor: '#FFFFFF', borderRadius: radius.card, borderWidth: 1, borderColor: colors.line, padding: 14, gap: 3 },
  kpiNum: { fontFamily: fonts.black, fontSize: 30, lineHeight: 38, letterSpacing: -0.5, color: colors.ink },
  chart: { backgroundColor: '#FFFFFF', borderRadius: radius.card, borderWidth: 1, borderColor: colors.line, marginHorizontal: 16, padding: 16, gap: 16 },
  barRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  bar: { height: 14, borderRadius: 7 },
  over: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#FFFFFF', borderRadius: radius.row, borderWidth: 1, borderColor: colors.line, padding: 12 },
});
