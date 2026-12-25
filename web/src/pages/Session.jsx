import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { AlarmClock, Flag, Hourglass, LogOut, Navigation, PlusCircle, Wallet } from 'lucide-react';
import Plate from '@/components/Plate';
import PaySheet from '@/components/PaySheet';
import RideCard from '@/components/RideCard';
import ReportSheet from '@/components/ReportSheet';
import TimerRing from '@/components/TimerRing';
import { Button, EmptyState, Sheet } from '@/components/ui';
import { calcFee, fmtClock, fmtMinutes, fmtTime, rupee } from '@/lib/format';
import { warnMs } from '@/lib/status';
import { useCatalog, useNow, useStore, useT } from '@/store/AppStore';

const COLORS = { ok: '#2FD27B', warn: '#FFC247', over: '#FF6B5E' };

/** The live parking screen: a big countdown, extend, and "I've left". */
export default function Session() {
  const { id } = useParams();
  const [params, setParams] = useSearchParams();
  const t = useT();
  const now = useNow();
  const navigate = useNavigate();
  const { mine, slots, actions } = useStore();
  const { laneOf, areaOf } = useCatalog();
  const [extendOpen, setExtendOpen] = useState(false);
  const [leaveOpen, setLeaveOpen] = useState(false);
  const [reportOpen, setReportOpen] = useState(false);
  const [payOpen, setPayOpen] = useState(false);

  const session = mine.find((m) => m.id === id);
  const slot = slots.find((s) => s.id === session?.slotId);

  // right after booking a paid slot, open the pay sheet once
  useEffect(() => {
    if (params.get('pay') === '1' && session && !session.paid) setPayOpen(true);
    if (params.has('pay')) setParams({}, { replace: true });
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  if (!session || !slot || session.status !== 'active') {
    return (
      <div className="session-page">
        <div className="container">
          <EmptyState title={t('sessionEnded')} body={t('sessionEndedBody')} action={<Button variant="light" to="/">{t('done')}</Button>} />
        </div>
      </div>
    );
  }

  const lane = laneOf(slot);
  const area = areaOf(slot);
  const total = session.endsAt - session.startedAt;
  const remaining = session.endsAt - now;
  const phase = remaining > warnMs(session) ? 'ok' : remaining > 0 ? 'warn' : 'over';
  const owes = session.fee > 0 && !session.paid;

  const extend = async (min) => {
    try {
      await actions.extendSession(session.id, min);
      setExtendOpen(false);
      actions.showToast(t('extended', { n: fmtMinutes(min) }));
    } catch (err) { actions.fail(err); }
  };
  const leave = async () => {
    try {
      await actions.endSession(session.id);
      navigate(`/summary/${session.id}`, { replace: true });
    } catch (err) { actions.fail(err); }
  };

  return (
    <div className="session-page">
      <div className="container session-grid">
        <section className="session-main">
          <p className="session-where">{`${t('bay', { n: slot.label })} · ${lane?.name}, ${area?.name}`}</p>
          <TimerRing size={Math.min(300, window.innerWidth - 56)} stroke={16} progress={phase === 'over' ? 1 : remaining / total} color={COLORS[phase]}>
            <span className="ring-label">{phase === 'over' ? t('overBy') : t('timeLeft')}</span>
            <span className="ring-clock" style={{ color: phase === 'ok' ? '#fff' : COLORS[phase] }}>
              {phase === 'over' ? `+${fmtClock(now - session.endsAt)}` : fmtClock(remaining)}
            </span>
            <span className="ring-label">{t('endsAtTime', { time: fmtTime(session.endsAt) })}</span>
          </TimerRing>

          <Plate number={session.plate} size="lg" />

          {phase !== 'ok' ? (
            <div className={`session-banner banner-${phase}`}>
              {phase === 'warn' ? <Hourglass size={22} aria-hidden /> : <AlarmClock size={22} aria-hidden />}
              <strong>{phase === 'warn' ? t('bannerWarn') : t('bannerOver')}</strong>
            </div>
          ) : null}

          <div className="row gap session-actions">
            <Button variant="light" block icon={PlusCircle} onClick={() => setExtendOpen(true)}>{t('extend')}</Button>
            <Button block icon={LogOut} onClick={() => setLeaveOpen(true)}>{t('imLeaving')}</Button>
          </div>
        </section>

        <section className="session-sheet">
          {owes ? (
            <div className="owe">
              <Wallet size={22} aria-hidden />
              <div>
                <strong>{t('payPending')}</strong>
                <p className="small muted">{`${rupee(session.fee)} ${t('toHost', { host: lane?.host ?? '' })}`}</p>
              </div>
              <Button small onClick={() => setPayOpen(true)}>{t('payShort')}</Button>
            </div>
          ) : null}
          <RideCard sessionId={session.id} />
          <dl className="summary">
            <div><dt>{t('fee')}</dt><dd>{session.fee > 0 ? `${rupee(session.fee)}${session.paid ? ` · ${t('paid')}` : ''}` : t('freeOfCost')}</dd></div>
            <div><dt>{t('started')}</dt><dd>{fmtTime(session.startedAt)}</dd></div>
            <div><dt>{t('reminder')}</dt><dd>{fmtTime(session.endsAt - warnMs(session))}</dd></div>
          </dl>
          <div className="row gap">
            <Button variant="light" block icon={Navigation} href={`https://www.google.com/maps/search/?api=1&query=${slot.lat},${slot.lng}`} target="_blank" rel="noreferrer">{t('findMyCar')}</Button>
            <Button variant="light" block icon={Flag} onClick={() => setReportOpen(true)}>{t('report')}</Button>
          </div>
          <Link to="/" className="center muted small">{t('tabHome')}</Link>
        </section>
      </div>

      <Sheet open={extendOpen} onClose={() => setExtendOpen(false)} label={t('extendTitle')}>
        <h2>{t('extendTitle')}</h2>
        <p className="muted">{t('extendBody')}</p>
        <div className="stack">
          {[30, 60, 120].map((min) => {
            const extra = calcFee(slot.pricePerHour, min);
            return (
              <button key={min} type="button" className="extend-option" onClick={() => extend(min)}>
                <strong>{`+ ${fmtMinutes(min)}`}</strong>
                <span>{extra > 0 ? `+ ${rupee(extra)}` : t('freeOfCost')}</span>
              </button>
            );
          })}
        </div>
        <Button variant="ghost" block onClick={() => setExtendOpen(false)}>{t('cancel')}</Button>
      </Sheet>

      <Sheet open={leaveOpen} onClose={() => setLeaveOpen(false)} label={t('leaveTitle')}>
        <h2>{t('leaveTitle')}</h2>
        <p className="muted">{t('leaveBody')}</p>
        <div className="row gap">
          <Button variant="ghost" block onClick={() => setLeaveOpen(false)}>{t('cancel')}</Button>
          <Button block onClick={leave}>{t('imLeaving')}</Button>
        </div>
      </Sheet>

      <PaySheet
        open={payOpen}
        amount={session.fee}
        host={lane?.host ?? 'Host'}
        upi={slot.upi ?? 'host@upi'}
        onClose={() => setPayOpen(false)}
        onPaid={async () => {
          try {
            await actions.markPaid(session.id);
            setPayOpen(false);
            actions.showToast(t('payDone'));
          } catch (err) { actions.fail(err); }
        }}
      />
      <ReportSheet open={reportOpen} slotId={slot.id} onClose={() => setReportOpen(false)} />
    </div>
  );
}
