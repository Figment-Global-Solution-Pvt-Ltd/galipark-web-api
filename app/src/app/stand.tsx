import React, { useCallback, useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { api, type StandDetail } from '@/api';
import { useToast } from '@/components/Toast';
import { Button, EmptyState, Field, Header, Screen, SectionTitle } from '@/components/ui';
import { fmtAgo, fmtTime } from '@/lib/format';
import { useNow, useStore, useT } from '@/store/AppStore';
import { colors, fonts, radius, type } from '@/theme';

const KEY = 'galipark.stand'; // this phone only: { pin, autoNo }

/**
 * The shared auto stand ("Saanjha Gali"). Anyone can look. With the lane's PIN an auto driver, or the stand captain,
 * taps a number when that auto leaves or returns, and takes waiting passengers. Big buttons on purpose.
 */
export default function StandScreen() {
  const t = useT();
  const now = useNow();
  const toast = useToast();
  const { actions } = useStore();
  const [stand, setStand] = useState<StandDetail | null>(null);
  const [none, setNone] = useState(false);
  const [pin, setPin] = useState('');
  const [autoNo, setAutoNo] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    try {
      const list = await api.stands();
      if (list.length === 0) return setNone(true);
      setStand(await api.stand(list[0].laneId));
      setNone(false);
    } catch {
      // keep the last picture; the next round tries again
    }
  }, []);

  useEffect(() => {
    AsyncStorage.getItem(KEY)
      .then((raw) => {
        if (!raw) return;
        const saved = JSON.parse(raw);
        setPin(saved.pin ?? '');
        setAutoNo(saved.autoNo ?? null);
      })
      .catch(() => {});
    const first = setTimeout(load, 0);
    const id = setInterval(load, 4000);
    return () => {
      clearTimeout(first);
      clearInterval(id);
    };
  }, [load]);

  const run = async (call: () => Promise<StandDetail>, mine: number) => {
    if (!/^\d{6}$/.test(pin)) {
      toast(t('standPin'), 'warn');
      return;
    }
    setBusy(true);
    try {
      setStand(await call());
      setAutoNo(mine);
      AsyncStorage.setItem(KEY, JSON.stringify({ pin, autoNo: mine })).catch(() => {});
      actions.refresh();
    } catch (err) {
      toast((err as Error).message, 'warn');
    } finally {
      setBusy(false);
    }
  };

  if (!stand) {
    return (
      <Screen header={<Header title={t('standTitle')} />}>
        {none ? <EmptyState icon="car-outline" title={t('standNone')} body={t('standBody')} /> : null}
      </Screen>
    );
  }

  const parts = [
    { n: stand.bays.autos, label: t('standBaysAutos'), fg: colors.stand, bg: colors.standSoft },
    { n: stand.bays.open, label: t('standBaysOpen'), fg: colors.free, bg: colors.freeSoft },
    { n: stand.bays.parked, label: t('standBaysParked'), fg: colors.ink2, bg: colors.offSoft },
  ];

  return (
    <Screen header={<Header title={t('standTitle')} subtitle={`${stand.laneName} · ${stand.hint}`} />}>
      <View style={styles.card}>
        <Text style={type.h2}>{stand.name}</Text>
        <Text style={styles.count}>{t('standAutosHere', { n: stand.autosHere, total: stand.autosTotal })}</Text>
        <View style={styles.split}>
          {parts.map((p) => (
            <View key={p.label} style={[styles.part, { backgroundColor: p.bg }]}>
              <Text style={[styles.partNum, { color: p.fg }]}>{p.n}</Text>
              <Text style={[styles.partLabel, { color: p.fg }]}>{p.label}</Text>
            </View>
          ))}
        </View>
        {stand.inPeak && stand.peakEndsAt ? <Text style={styles.warn}>{t('standPeak', { time: fmtTime(Date.parse(stand.peakEndsAt)) })}</Text> : null}
        {stand.bays.short > 0 && stand.nextFreeAt ? <Text style={styles.warn}>{t('standShort', { n: stand.bays.short, time: fmtTime(Date.parse(stand.nextFreeAt)) })}</Text> : null}
        <Text style={type.small}>{t('standAgreed', { n: stand.agreedCount, total: stand.autosTotal })}</Text>
        <Text style={type.small}>{t('standRules', { peaks: stand.peaks.replace(/,/g, ', '), n: stand.maxStayMin })}</Text>
      </View>

      <View style={[styles.card, { backgroundColor: colors.signSoft, borderColor: colors.signSoft }]}>
        <Text style={type.h3}>{t('standHowTitle')}</Text>
        {(['standNotOwned', 'standHow1', 'standHow2', 'standHow3'] as const).map((key) => (
          <View key={key} style={styles.how}>
            <Ionicons name="checkmark-circle" size={18} color={colors.sign} />
            <Text style={[type.body, { flex: 1 }]}>{t(key)}</Text>
          </View>
        ))}
      </View>

      <SectionTitle title={t('standIamAuto')} />
      <View style={{ paddingHorizontal: 16, gap: 10 }}>
        <Field label={t('standPin')} value={pin} onChangeText={(v) => setPin(v.replace(/\D/g, ''))} keyboardType="number-pad" maxLength={6} secureTextEntry placeholder="••••••" />
        <View style={styles.grid}>
          {stand.autos.map((a) => (
            <Pressable
              key={a.no}
              accessibilityLabel={`auto ${a.no}`}
              disabled={busy}
              onPress={() => run(() => api.standAuto(stand.laneId, { pin, autoNo: a.no, here: !a.here }), a.no)}
              style={[styles.tile, a.here ? styles.tileHere : styles.tileAway]}
            >
              <MaterialCommunityIcons name="rickshaw" size={22} color={a.here ? colors.stand : colors.muted} />
              <Text style={[styles.tileNum, !a.here && { color: colors.muted }]}>{a.no}</Text>
              <Text style={type.tiny}>{t(a.here ? 'standHereLbl' : 'standAwayLbl')}</Text>
            </Pressable>
          ))}
        </View>
        <Text style={type.small}>{t('standSafe')}</Text>
      </View>

      <SectionTitle title={t('standWaiting')} />
      <View style={{ paddingHorizontal: 16, gap: 10 }}>
        {stand.waiting.length === 0 ? <Text style={type.body}>{t('standNoWaiting')}</Text> : null}
        {stand.waiting.length > 0 ? (
          <>
            <Text style={type.h3}>{t('standYourNo')}</Text>
            <View style={styles.numbers}>
              {stand.autos.map((a) => (
                <Pressable key={a.no} accessibilityLabel={`my auto ${a.no}`} onPress={() => setAutoNo(a.no)} style={[styles.number, autoNo === a.no && styles.numberOn]}>
                  <Text style={[type.h3, autoNo === a.no && { color: '#FFFFFF' }]}>{a.no}</Text>
                </Pressable>
              ))}
            </View>
          </>
        ) : null}
        {stand.waiting.map((r, i) => (
          <View key={r.id} style={styles.ride}>
            <Text style={[type.h3, { flex: 1 }]}>{`#${i + 1} · ${t('standAsked', { when: fmtAgo(t, Date.parse(r.createdAt), now) })}`}</Text>
            <Button
              label={t('standTake')}
              variant="orange"
              small
              disabled={busy || !autoNo}
              onPress={() => autoNo && run(() => api.takeRide(stand.laneId, r.id, { pin, autoNo }), autoNo)}
            />
          </View>
        ))}
        <Text style={[type.small, { marginTop: 8 }]}>{t('standSince', { p: stand.since.parkings, t: stand.since.ridesTaken, a: stand.since.ridesAsked })}</Text>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  card: { marginHorizontal: 16, marginTop: 6, marginBottom: 8, padding: 16, gap: 8, backgroundColor: '#FFFFFF', borderRadius: radius.card, borderWidth: 1, borderColor: colors.line },
  count: { fontFamily: fonts.black, fontSize: 30, lineHeight: 38, color: colors.ink },
  split: { flexDirection: 'row', gap: 8 },
  part: { flex: 1, alignItems: 'center', paddingVertical: 10, paddingHorizontal: 4, borderRadius: radius.row },
  partNum: { fontFamily: fonts.black, fontSize: 30, lineHeight: 38 },
  partLabel: { fontFamily: fonts.bold, fontSize: 11, lineHeight: 16, textAlign: 'center' },
  warn: { fontFamily: fonts.bold, fontSize: 13, lineHeight: 19, color: colors.soon, backgroundColor: colors.soonSoft, borderRadius: radius.row, padding: 10 },
  how: { flexDirection: 'row', gap: 8, alignItems: 'flex-start' },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  tile: { width: '23%', flexGrow: 1, alignItems: 'center', paddingVertical: 10, borderRadius: radius.row, borderWidth: 2 },
  tileHere: { backgroundColor: colors.standSoft, borderColor: '#E0A800' },
  tileAway: { backgroundColor: '#FFFFFF', borderColor: colors.line, borderStyle: 'dashed' },
  tileNum: { fontFamily: fonts.black, fontSize: 22, lineHeight: 30, color: colors.stand },
  numbers: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  number: { width: 44, height: 44, borderRadius: 12, borderWidth: 1.5, borderColor: colors.line, backgroundColor: '#FFFFFF', alignItems: 'center', justifyContent: 'center' },
  numberOn: { backgroundColor: colors.sign, borderColor: colors.sign },
  ride: { flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: '#FFFFFF', borderRadius: radius.row, borderWidth: 1, borderColor: colors.line, padding: 12 },
});
