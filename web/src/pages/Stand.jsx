import { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Bell, Lock } from 'lucide-react';
import AutoIcon from '@/components/AutoIcon';
import StandLane from '@/components/StandLane';
import { api } from '@/api';
import { Button, Card, Chip, EmptyState, PageHeader, SectionTitle } from '@/components/ui';
import { useApi } from '@/hooks/useApi';
import { fmtAgo, fmtTime } from '@/lib/format';
import { useNow, useStore, useT } from '@/store/AppStore';

const KEY = 'galipark.stand'; // this phone only: { pin, autoNo }

/**
 * The shared auto stand ("Saanjha Gali"). Anyone can look. With the lane's PIN an auto driver, or the stand captain,
 * taps a number when that auto leaves or returns, and takes waiting passengers. Made for big thumbs on a small phone.
 */
export default function Stand() {
  const t = useT();
  const now = useNow();
  const { slots, actions } = useStore();
  const [params, setParams] = useSearchParams();
  const list = useApi(() => api.stands(), [slots], { every: 8000 }).data;
  const laneId = params.get('lane') ?? list?.[0]?.laneId ?? null;
  const { data, reload } = useApi(() => (laneId ? api.stand(laneId) : Promise.resolve(null)), [laneId, slots], { every: 8000 });
  const [saved] = useState(() => JSON.parse(localStorage.getItem(KEY) ?? '{}'));
  const [pin, setPin] = useState(saved.pin ?? '');
  const [autoNo, setAutoNo] = useState(saved.autoNo ?? 1);
  const [busy, setBusy] = useState(false);
  const pinOk = /^\d{6}$/.test(pin);
  // browsers allow notifications only on https or localhost
  const [notify, setNotify] = useState(() => (typeof Notification === 'undefined' || !window.isSecureContext ? 'none' : Notification.permission));
  const stand = data?.laneId === laneId ? data : null;

  const run = async (call, mine) => {
    if (!pinOk) return actions.showToast(t('standPin'), 'warn');
    setBusy(true);
    try {
      await call();
      localStorage.setItem(KEY, JSON.stringify({ pin, autoNo: mine }));
      await Promise.all([reload(), actions.refresh()]);
    } catch (err) {
      actions.fail(err);
    } finally {
      setBusy(false);
    }
    return undefined;
  };

  if (list && list.length === 0) return <div className="container page narrow"><EmptyState icon={AutoIcon} title={t('standNone')} /></div>;

  return (
    <div className="container page narrow">
      <PageHeader title={t('standTitle')} subtitle={t('standBody')} />
      {list?.length > 1 ? (
        <div className="chips chips-scroll">{list.map((s) => <Chip key={s.laneId} selected={s.laneId === laneId} onClick={() => setParams({ lane: s.laneId }, { replace: true })}>{s.name}</Chip>)}</div>
      ) : null}

      {stand ? (
        <div className="stack">
          {notify === 'default' ? <Button variant="light" block icon={Bell} onClick={() => Notification.requestPermission().then(setNotify)}>{t('newsAllow')}</Button> : null}
          <div className="stand-how">
            <h3>{t('standHowTitle')}</h3>
            <ul>
              {['standNotOwned', 'standHow1', 'standHow2', 'standHow3'].map((key) => <li key={key}>{t(key)}</li>)}
            </ul>
          </div>

          <Card className="stack">
            <div>
              <h2>{stand.name}</h2>
              <p className="small muted">{`${stand.laneName} · ${stand.hint}`}</p>
            </div>
            <div className="stand-count">{t('standAutosHere', { n: stand.autosHere, total: stand.autosTotal })}</div>
            <StandLane stand={stand} />
            {!stand.inPeak && stand.autosHere > 0 ? (
              <p className="stand-math">{t('standMath', { here: stand.autosHere, spare: Math.min(stand.reserve, stand.autosTotal - stand.autosHere), per: stand.autosPerBay, bays: stand.bays.autos })}</p>
            ) : null}
            <div className="stand-split">
              <div className="stand-part part-autos"><strong>{stand.bays.autos}</strong><span>{t('standBaysAutos')}</span></div>
              <div className="stand-part part-open"><strong>{stand.bays.open}</strong><span>{t('standBaysOpen')}</span></div>
              <div className="stand-part part-parked"><strong>{stand.bays.parked}</strong><span>{t('standBaysParked')}</span></div>
            </div>
            {stand.inPeak ? <p className="stand-warn">{t('standPeak', { time: fmtTime(Date.parse(stand.peakEndsAt)) })}</p> : null}
            {stand.bays.short > 0 && stand.nextFreeAt ? <p className="stand-warn">{t('standShort', { n: stand.bays.short, time: fmtTime(Date.parse(stand.nextFreeAt)) })}</p> : null}
            <p className="small muted">{`${t('standAgreed', { n: stand.agreedCount, total: stand.autosTotal })} · ${t('standRules', { peaks: stand.peaks.replaceAll(',', ', ') || '-', n: stand.maxStayMin })}`}</p>
          </Card>

          <Card className="stack">
            <h3>{t('standIamAuto')}</h3>
            <label className="field">
              <span><Lock size={14} aria-hidden /> {t('standPin')}</span>
              <input inputMode="numeric" autoComplete="off" maxLength={6} value={pin} onChange={(e) => setPin(e.target.value.replace(/\D/g, ''))} placeholder="••••••" />
            </label>
            <div className="auto-grid">
              {stand.autos.map((a) => (
                <button key={a.no} type="button" disabled={busy} className={`auto-tile ${a.here ? 'auto-here' : 'auto-away'}`} aria-pressed={a.here}
                  onClick={() => { setAutoNo(a.no); run(() => api.standAuto(laneId, { pin, autoNo: a.no, here: !a.here }), a.no); }}>
                  <AutoIcon size={24} aria-hidden />
                  <strong>{a.no}</strong>
                  <small>{t(a.here ? 'standHereLbl' : 'standAwayLbl')}</small>
                </button>
              ))}
            </div>
            <p className="small muted">{t('standSafe')}</p>
          </Card>

          <SectionTitle>{t('standWaiting')}</SectionTitle>
          {stand.waiting.length === 0 ? <p className="muted">{t('standNoWaiting')}</p> : (
            <Card className="stack">
              <label className="field">
                <span>{t('standYourNo')}</span>
                <select value={autoNo} onChange={(e) => setAutoNo(Number(e.target.value))}>
                  {stand.autos.map((a) => <option key={a.no} value={a.no}>{a.no}</option>)}
                </select>
              </label>
              {stand.waiting.map((r, i) => (
                <div key={r.id} className="row between gap">
                  <span>{`#${i + 1} · ${t('standAsked', { when: fmtAgo(t, Date.parse(r.createdAt), now) })}`}</span>
                  <Button small variant="orange" disabled={busy} onClick={() => run(() => api.takeRide(laneId, r.id, { pin, autoNo }), autoNo)}>{t('standTake')}</Button>
                </div>
              ))}
            </Card>
          )}
          <p className="small muted">{t('standSince', { p: stand.since.parkings, t: stand.since.ridesTaken, a: stand.since.ridesAsked })}</p>
        </div>
      ) : <div className="loading" />}
    </div>
  );
}
