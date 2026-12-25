import { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Bike, CarFront, Home, Landmark, LayoutGrid, QrCode, Ticket } from 'lucide-react';
import LaneMap, { LaneLegend } from '@/components/LaneMap';
import Plate from '@/components/Plate';
import SlotRow from '@/components/SlotRow';
import { Button, Chip, EmptyState, Segmented } from '@/components/ui';
import { fmtClock } from '@/lib/format';
import { useCatalog, useNow, useSlotState, useStore, useT } from '@/store/AppStore';

/** Home page: how many slots are free near the main road, a live lane, and the list of slots. */
export default function Explore() {
  const t = useT();
  const navigate = useNavigate();
  const now = useNow();
  const { slots, mine } = useStore();
  const { areas, lanes } = useCatalog();
  const stateOf = useSlotState();

  const [areaId, setAreaId] = useState('sitabuldi');
  const [vehicleType, setVehicleType] = useState('car') // cars first: that is where the parking pressure is;
  const [kind, setKind] = useState('all'); // all | public | private

  const area = areas.find((a) => a.id === areaId) ?? areas[0];
  const active = mine.find((m) => m.status === 'active');

  // every slot in this area for this vehicle, with its live status
  const rows = useMemo(
    () =>
      slots
        .filter((s) => s.areaId === areaId && s.vehicle === vehicleType && (kind === 'all' || s.kind === kind))
        .map((slot) => ({ slot, state: stateOf(slot) })),
    [slots, areaId, vehicleType, kind, stateOf],
  );
  const free = rows.filter((r) => r.state.status === 'free').sort((a, b) => a.slot.walkMin - b.slot.walkMin);
  const busy = rows.filter((r) => r.state.status !== 'free').sort((a, b) => (a.state.until ?? 0) - (b.state.until ?? 0));

  // the lane with the most free bays is shown in the blue header
  const heroLane = useMemo(() => {
    const inArea = lanes.filter((l) => l.areaId === areaId && slots.some((s) => s.laneId === l.id && s.vehicle === vehicleType));
    if (inArea.length === 0) return null;
    const freeIn = (lane) => slots.filter((s) => s.laneId === lane.id && s.vehicle === vehicleType && stateOf(s).status === 'free').length;
    return inArea.reduce((best, lane) => (freeIn(lane) > freeIn(best) ? lane : best), inArea[0]);
  }, [areaId, vehicleType, slots, lanes, stateOf]);
  const heroBays = slots.filter((s) => s.laneId === heroLane?.id && s.vehicle === vehicleType);

  return (
    <>
      <section className="hero">
        <div className="container hero-grid">
          <div>
            <p className="hero-greet">{t('greeting')}</p>
            <h1 className="hero-headline">
              {free.length === 1 ? t('freeHeadlineOne', { place: area?.landmark }) : t('freeHeadline', { n: free.length, place: area?.landmark })}
            </h1>

            <div className="chips chips-scroll">
              {areas.map((a) => (
                <Chip key={a.id} onDark selected={a.id === areaId} onClick={() => setAreaId(a.id)}>{a.name}</Chip>
              ))}
            </div>

            <Segmented
              onDark
              value={vehicleType}
              onChange={setVehicleType}
              options={[
                { key: 'car', label: t('car'), icon: CarFront },
                { key: 'bike', label: t('bike'), icon: Bike },
              ]}
            />

            <div className="hero-actions">
              <Button variant="orange" icon={Ticket} to={free[0] ? `/book/${free[0].slot.id}` : '/book'}>{t('bookSlot')}</Button>
              <Button variant="light" icon={QrCode} to="/scan">{t('scanToPark')}</Button>
            </div>
          </div>

          {heroLane ? (
            <div className="hero-lane">
              <LaneMap
                title={`${heroLane.name}, ${area?.name}`}
                bays={heroBays}
                stateOf={stateOf}
                onPick={(bay) => navigate(`/book/${bay.id}`)}
              />
              <LaneLegend bays={heroBays} />
            </div>
          ) : null}
        </div>
      </section>

      <div className="container">
        {active ? (
          <Link to={`/session/${active.id}`} className="active-card">
            <div>
              <span className="small on-dark-muted">{t('parkedNow')}</span>
              <Plate number={active.plate} size="sm" />
            </div>
            <div className="active-time">
              <strong>{now < active.endsAt ? fmtClock(active.endsAt - now) : t('timeOver')}</strong>
              <span className="small on-dark-muted">{t('viewSession')}</span>
            </div>
          </Link>
        ) : null}

        <div className="chips filters">
          <Chip selected={kind === 'all'} icon={LayoutGrid} onClick={() => setKind('all')}>{t('all')}</Chip>
          <Chip selected={kind === 'public'} icon={Landmark} onClick={() => setKind('public')}>{t('public')}</Chip>
          <Chip selected={kind === 'private'} icon={Home} onClick={() => setKind('private')}>{t('private')}</Chip>
        </div>

        {rows.length === 0 ? <EmptyState icon={CarFront} title={t('noSlots')} body={t('noSlotsBody')} /> : null}

        {free.length > 0 ? (
          <>
            <h2 className="list-title">{t('sectionFree')}</h2>
            <div className="slot-grid">
              {free.map(({ slot, state }) => <SlotRow key={slot.id} slot={slot} state={state} />)}
            </div>
          </>
        ) : null}

        {busy.length > 0 ? (
          <>
            <h2 className="list-title">{t('sectionBusy')}</h2>
            <div className="slot-grid">
              {busy.map(({ slot, state }) => <SlotRow key={slot.id} slot={slot} state={state} />)}
            </div>
          </>
        ) : null}

        <p className="center muted small page-note">{t('demoFooter')}</p>
      </div>
    </>
  );
}
