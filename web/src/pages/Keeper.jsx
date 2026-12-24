import { useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Lock, Store } from 'lucide-react';
import { api } from '@/api';
import { Button, Card, Chip, PageHeader } from '@/components/ui';
import { fmtTime } from '@/lib/format';
import { useCatalog, useNow, useStore, useT } from '@/store/AppStore';

const DURATIONS = [30, 60, 120, 240];
const KEY = 'galipark.keeper'; // this phone only: { laneId, pin, name }

/**
 * The shopkeeper / watchman "lane full" button. No account: the lane's 6-digit PIN (from the GaliPark team) is the key.
 * Made for a shopkeeper's phone: two big buttons, remembers the lane, PIN and name.
 */
export default function Keeper() {
  const t = useT();
  const now = useNow();
  const { slots, actions } = useStore();
  const { areas, lanes } = useCatalog();
  const [params] = useSearchParams();
  const saved = useMemo(() => JSON.parse(localStorage.getItem(KEY) ?? '{}'), []);
  const [areaId, setAreaId] = useState(null);
  const [laneId, setLaneId] = useState(params.get('lane') ?? saved.laneId ?? null);
  const [pin, setPin] = useState(saved.pin ?? '');
  const [name, setName] = useState(saved.name ?? '');
  const [minutes, setMinutes] = useState(120);
  const [busy, setBusy] = useState(false);

  const lane = lanes.find((l) => l.id === laneId);
  const area = areas.find((a) => a.id === (areaId ?? lane?.areaId)) ?? areas[0];
  const publicLanes = lanes.filter((l) => l.areaId === area?.id && l.kind === 'public');

  // what drivers see right now for this lane
  const bays = slots.filter((s) => s.laneId === laneId);
  const full = bays.find((s) => s.status === 'full' && now < s.until);
  const freeCount = bays.filter((s) => s.status === 'free' || (s.status === 'full' && now >= s.until)).length;
  const pinOk = /^\d{6}$/.test(pin);

  const run = async (call, doneKey) => {
    setBusy(true);
    try {
      const res = await call();
      localStorage.setItem(KEY, JSON.stringify({ laneId, pin, name }));
      actions.showToast(t(doneKey, { time: res.until ? fmtTime(Date.parse(res.until)) : '' }));
      await actions.refresh();
    } catch (err) {
      actions.fail(err);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="container page narrow">
      <PageHeader title={t('keeperTitle')} subtitle={t('keeperBody')} />

      <Card className="stack">
        <h3><Store size={18} aria-hidden /> {t('keeperLane')}</h3>
        <div className="chips chips-scroll">{areas.map((a) => <Chip key={a.id} selected={a.id === area?.id} onClick={() => { setAreaId(a.id); setLaneId(null); }}>{a.name}</Chip>)}</div>
        <div className="chips chips-scroll">{publicLanes.map((l) => <Chip key={l.id} selected={l.id === laneId} onClick={() => setLaneId(l.id)}>{l.name}</Chip>)}</div>

        {lane ? (
          <>
            <div className={`keeper-state ${full ? 'is-full' : ''}`}>
              {full ? t('keeperStateFull', { time: fmtTime(full.until) }) : t('keeperStateOpen', { n: freeCount })}
            </div>
            <label className="field">
              <span><Lock size={14} aria-hidden /> {t('keeperPin')}</span>
              <input inputMode="numeric" autoComplete="off" maxLength={6} value={pin} onChange={(e) => setPin(e.target.value.replace(/\D/g, ''))} placeholder="••••••" />
            </label>
            <p className="small muted">{t('keeperNoPin')}</p>
            <label className="field">
              <span>{t('keeperName')}</span>
              <input value={name} maxLength={40} onChange={(e) => setName(e.target.value)} placeholder="Raju, tea stall" />
            </label>
            <div>
              <span className="small muted">{t('keeperFor')}</span>
              <div className="chips">{DURATIONS.map((m) => <Chip key={m} selected={m === minutes} onClick={() => setMinutes(m)}>{m < 60 ? `${m} min` : `${m / 60} h`}</Chip>)}</div>
            </div>
            <button type="button" className="keeper-btn keeper-full" disabled={busy || !pinOk} onClick={() => run(() => api.keeperFull(laneId, { pin, minutes, keeper: name }), 'keeperDoneFull')}>{t('keeperFullBtn')}</button>
            <button type="button" className="keeper-btn keeper-open" disabled={busy || !pinOk} onClick={() => run(() => api.keeperOpen(laneId, pin), 'keeperDoneOpen')}>{t('keeperOpenBtn')}</button>
          </>
        ) : null}
      </Card>
    </div>
  );
}
