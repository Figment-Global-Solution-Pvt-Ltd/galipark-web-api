import { Link } from 'react-router-dom';
import { Clock, Ticket, Wallet } from 'lucide-react';
import Plate from '@/components/Plate';
import { Button, Card, EmptyState, PageHeader } from '@/components/ui';
import { fmtClock, fmtDay, fmtMinutes, fmtTime, rupee } from '@/lib/format';
import { useCatalog, useNow, useStore, useT } from '@/store/AppStore';

/** Running parking, past parking and small stats. */
export default function MyParking() {
  const t = useT();
  const now = useNow();
  const { mine, slots } = useStore();
  const { laneOf } = useCatalog();

  const active = mine.filter((m) => m.status === 'active');
  const past = mine.filter((m) => m.status === 'ended').sort((a, b) => b.startedAt - a.startedAt);
  const totalMin = past.reduce((n, s) => n + Math.round(((s.endedAt ?? s.endsAt) - s.startedAt) / 60000), 0);
  const spent = past.reduce((n, s) => n + s.fee, 0);

  const describe = (s) => {
    const slot = slots.find((x) => x.id === s.slotId);
    const lane = laneOf(slot);
    return `${t('bay', { n: slot?.label ?? '' })}, ${lane?.name ?? ''}`;
  };

  return (
    <div className="container page narrow">
      <PageHeader title={t('tabParking')} />

      {mine.length === 0 ? (
        <EmptyState icon={Ticket} title={t('noParkingTitle')} body={t('noParkingBody')} action={<Button variant="orange" to="/book">{t('bookSlot')}</Button>} />
      ) : null}

      {active.map((s) => (
        <Link key={s.id} to={`/session/${s.id}`} className="active-card">
          <div>
            <span className="small on-dark-muted">{t('parkedNow')} · {describe(s)}</span>
            <Plate number={s.plate} size="sm" />
          </div>
          <div className="active-time">
            <strong>{now < s.endsAt ? fmtClock(s.endsAt - now) : t('timeOver')}</strong>
            <span className="small on-dark-muted">{t('viewSession')}</span>
          </div>
        </Link>
      ))}

      {past.length > 0 ? (
        <>
          <div className="stats">
            <div><strong>{past.length}</strong><span>{t('statTrips')}</span></div>
            <div><strong>{(totalMin / 60).toFixed(1)}</strong><span>{t('statHours')}</span></div>
            <div><strong>{rupee(spent)}</strong><span>{t('statSpent')}</span></div>
          </div>
          <h2 className="list-title">{t('history')}</h2>
          <div className="stack">
            {past.map((s) => (
              <Card key={s.id} className="history-row">
                <div>
                  <strong>{describe(s)}</strong>
                  <p className="small muted"><Clock size={13} aria-hidden /> {fmtDay(s.startedAt, now)}, {fmtTime(s.startedAt)} · {fmtMinutes(s.durationMin)}</p>
                  <Plate number={s.plate} size="sm" />
                </div>
                <span className="history-fee"><Wallet size={14} aria-hidden /> {s.fee > 0 ? rupee(s.fee) : t('freeOfCost')}</span>
              </Card>
            ))}
          </div>
        </>
      ) : null}
    </div>
  );
}
