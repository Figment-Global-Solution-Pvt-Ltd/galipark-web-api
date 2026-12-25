import { useState } from 'react';
import { CarTaxiFront } from 'lucide-react';
import { api } from '@/api';
import { Button } from '@/components/ui';
import { useApi } from '@/hooks/useApi';
import { useStore, useT } from '@/store/AppStore';

/** On the parking screen: call an auto from the shared stand nearby, so parking here brings the autos passengers. */
export default function RideCard({ sessionId }) {
  const t = useT();
  const { actions, slots } = useStore();
  const { data, reload } = useApi(() => api.rideFor(sessionId), [sessionId, slots], { every: 5000 });
  const [busy, setBusy] = useState(false);
  if (!data?.stand) return null;
  const { stand, request } = data;

  const ask = async () => {
    setBusy(true);
    try {
      await api.askRide(sessionId);
      await reload();
    } catch (err) {
      actions.fail(err);
    } finally {
      setBusy(false);
    }
  };

  let text = t(stand.distanceM < 20 ? 'rideHere' : 'rideBody', { n: stand.autosHere, lane: stand.laneName, m: stand.distanceM });
  if (request) text = request.autoNo ? t('rideComing', { n: request.autoNo, lane: stand.laneName }) : t('rideWait');
  else if (stand.autosHere === 0) text = t('rideNone');

  return (
    <div className="ride-card">
      <CarTaxiFront size={22} aria-hidden />
      <div className="grow">
        <strong>{t('rideTitle')}</strong>
        <p className="small">{text}</p>
      </div>
      {!request && stand.autosHere > 0 ? <Button small disabled={busy} onClick={ask}>{t('rideAsk')}</Button> : null}
    </div>
  );
}
