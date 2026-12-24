import { Link } from 'react-router-dom';
import { Footprints, Home, Landmark } from 'lucide-react';
import { Fresh, StatusPill } from '@/components/ui';
import VehicleIcon from '@/components/VehicleIcon';
import { fmtTime, rupee } from '@/lib/format';
import { useCatalog, useT } from '@/store/AppStore';

/** One slot in a list. Tapping it opens the booking page for that bay. */
export default function SlotRow({ slot, state }) {
  const t = useT();
  const { laneOf } = useCatalog();
  const lane = laneOf(slot);
  const KindIcon = slot.kind === 'private' ? Home : Landmark;
  const price = slot.pricePerHour > 0 ? `${rupee(slot.pricePerHour)}${t('perHour')}` : t('freeOfCost');

  return (
    <Link to={`/book/${slot.id}`} className="slot-row">
      <span className={`slot-icon slot-icon-${state.status}`}>
        <VehicleIcon type={slot.vehicle} />
      </span>
      <span className="slot-main">
        <strong>{`${t('bay', { n: slot.label })}, ${lane?.name ?? ''}`}</strong>
        <span className="muted small">
          <Footprints size={13} aria-hidden /> {t('walkMin', { n: slot.walkMin })} · {slot.distanceM} m
        </span>
        <span className="muted small">
          <KindIcon size={13} aria-hidden /> {slot.kind === 'private' ? t('private') : t('public')} · {price}
        </span>
        <Fresh at={slot.updatedAt} />
      </span>
      <span className="slot-side">
        <StatusPill status={state.status} probably={state.probably} />
        {state.until && state.status !== 'free' ? <span className="small muted">{fmtTime(state.until)}</span> : null}
      </span>
    </Link>
  );
}
