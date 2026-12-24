import { Link } from 'react-router-dom';
import { Bike, CarFront, LogOut, ParkingCircle } from 'lucide-react';
import { api } from '@/api';
import { Card, Fresh, LiveBadge, PageHeader, SectionTitle } from '@/components/ui';
import { useApi } from '@/hooks/useApi';
import { fmtAgo } from '@/lib/format';
import { useNow, useStore, useT } from '@/store/AppStore';

/**
 * The public "live lanes" screen: anyone can open it, nothing to sign in to. Free bays by area, and what just happened.
 * It reloads the moment the live stream says something changed (the shared slot list changes), and every 15 s as a safety net.
 */
export default function LiveCity() {
  const t = useT();
  const now = useNow();
  const { slots } = useStore();
  const { data } = useApi(() => api.live(), [slots], { every: 15000 });

  return (
    <div className="container page narrow">
      <PageHeader title={t('liveCityTitle')} subtitle={t('liveCityBody')} right={<LiveBadge />} />

      {data ? (
        <>
          <div className="kpi-grid kpi-grid-3">
            <Card className="kpi"><ParkingCircle size={22} aria-hidden /><strong className="free-text">{data.slots.free}</strong><span>{t('liveFreeNow')}</span></Card>
            <Card className="kpi"><CarFront size={22} aria-hidden /><strong>{data.slots.parked}</strong><span>{t('liveParked')}</span></Card>
            <Card className="kpi"><ParkingCircle size={22} aria-hidden /><strong>{data.slots.open}</strong><span>{t('liveOpen')}</span></Card>
          </div>
          <Fresh at={data.lastActivityAt ? Date.parse(data.lastActivityAt) : null} className="fresh-block" />

          <SectionTitle>{t('liveCityBody')}</SectionTitle>
          <div className="live-areas">
            {data.areas.map((a) => (
              <Link key={a.id} to="/book" className="live-area">
                <div className="live-area-top">
                  <strong>{a.name}</strong>
                  <span className={a.free > 0 ? 'free-text' : 'muted'}>{t('liveFreeOf', { free: a.free, total: a.total })}</span>
                </div>
                <div className="live-bar" role="img" aria-label={t('liveFreeOf', { free: a.free, total: a.total })}>
                  <span style={{ width: `${a.freePct}%` }} />
                </div>
              </Link>
            ))}
          </div>

          <SectionTitle>{t('liveActivity')}</SectionTitle>
          {data.feed.length === 0 ? <p className="muted">{t('liveNothing')}</p> : (
            <ul className="live-feed">
              {data.feed.map((e, i) => {
                const Icon = e.type === 'left' ? LogOut : e.vehicle === 'bike' ? Bike : CarFront;
                const vehicle = t(e.vehicle === 'bike' ? 'liveBike' : 'liveCar');
                return (
                  <li key={`${e.at}-${i}`} className={`live-event live-event-${e.type}`}>
                    <Icon size={18} aria-hidden />
                    <span>
                      <b>{t(e.type === 'left' ? 'livePlaceLeft' : 'livePlaceParked', { vehicle })}</b>
                      <span className="muted small"> · {e.lane}{e.area ? `, ${e.area}` : ''}</span>
                    </span>
                    <span className="small muted">{fmtAgo(t, Date.parse(e.at), now)}</span>
                  </li>
                );
              })}
            </ul>
          )}
          <p className="small muted mt">{t('liveNote')}</p>
        </>
      ) : null}
    </div>
  );
}
