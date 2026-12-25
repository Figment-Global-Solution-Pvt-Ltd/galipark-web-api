import React, { useCallback, useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { api, type RideInfo } from '@/api';
import { useToast } from '@/components/Toast';
import { useT } from '@/store/AppStore';
import { colors, radius, type } from '@/theme';
import { Button } from './ui';

/** On the parking screen: call an auto from the shared stand nearby, so parking here brings the autos passengers. */
export function RideCard({ sessionId }: { sessionId: string }) {
  const t = useT();
  const toast = useToast();
  const [data, setData] = useState<RideInfo | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(() => api.rideFor(sessionId).then(setData).catch(() => {}), [sessionId]);
  useEffect(() => {
    const first = setTimeout(load, 0);
    const id = setInterval(load, 4000);
    return () => {
      clearTimeout(first);
      clearInterval(id);
    };
  }, [load]);

  if (!data?.stand) return null;
  const { stand, request } = data;

  const ask = async () => {
    setBusy(true);
    try {
      setData(await api.askRide(sessionId));
    } catch (err) {
      toast((err as Error).message, 'warn');
    } finally {
      setBusy(false);
    }
  };

  let text = t(stand.distanceM < 20 ? 'rideHere' : 'rideBody', { n: stand.autosHere, lane: stand.laneName, m: stand.distanceM });
  if (request) text = request.autoNo ? t('rideComing', { n: request.autoNo, lane: stand.laneName }) : t('rideWait');
  else if (stand.autosHere === 0) text = t('rideNone');

  return (
    <View style={styles.card}>
      <View style={styles.row}>
        <MaterialCommunityIcons name="rickshaw" size={26} color={colors.stand} />
        <View style={{ flex: 1, gap: 2 }}>
          <Text style={type.h3}>{t('rideTitle')}</Text>
          <Text style={[type.body, { color: colors.ink }]}>{text}</Text>
        </View>
      </View>
      {!request && stand.autosHere > 0 ? <Button label={t('rideAsk')} small disabled={busy} onPress={ask} /> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { backgroundColor: colors.standSoft, borderRadius: radius.row, padding: 12, gap: 10 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12 },
});
