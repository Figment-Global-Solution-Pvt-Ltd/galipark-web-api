import { Check } from 'lucide-react';
import AutoIcon from '@/components/AutoIcon';
import VehicleIcon from '@/components/VehicleIcon';
import { STATUS_LOOK } from '@/lib/status';
import { useT } from '@/store/AppStore';

/**
 * A lane seen from above, like a seat map in a metro or cinema booking.
 * Every bay is a button: green = free, red = taken, blue ring = the one you picked.
 */
export default function LaneMap({ title, bays, stateOf, selectedId, onPick, compact }) {
  const t = useT();
  return (
    <div className={`lane ${compact ? 'lane-compact' : ''}`}>
      {title ? <div className="lane-title">{title}</div> : null}
      <div className="lane-bays">
        {bays.map((bay) => {
          const state = stateOf(bay);
          const look = STATUS_LOOK[state.status];
          const selected = bay.id === selectedId;
          return (
            <button
              key={bay.id}
              type="button"
              className={`bay bay-${look.cls} ${selected ? 'bay-selected' : ''}`}
              onClick={() => onPick(bay, state)}
              aria-label={`${t('bay', { n: bay.label })}, ${t(look.key)}`}
              aria-pressed={selected}
            >
              {selected ? <Check size={22} aria-hidden /> : state.status === 'stand' ? <AutoIcon size={26} aria-hidden /> : <VehicleIcon type={bay.vehicle} />}
              {state.status === 'stand' ? <span className="bay-kind">{t('wordAuto')}</span> : null}
              {bay.stand && ['occupied', 'soon', 'over'].includes(state.status) ? <span className="bay-kind">{t('wordCar')}</span> : null}
              <span className="bay-label">{bay.label}</span>
            </button>
          );
        })}
      </div>
      <div className="lane-dashes" aria-hidden>
        {Array.from({ length: 16 }).map((_, i) => <i key={i} />)}
      </div>
    </div>
  );
}

/** The key under the map: Free / Taken / Selected / Paused. */
export function LaneLegend({ bays = [] }) {
  const t = useT();
  const items = [
    ['free', t('legendFree')],
    ['busy', t('legendTaken')],
    ['selected', t('legendSelected')],
    ['off', t('legendOff')],
    // the yellow key only where a lane is shared with an auto stand
    ...(bays.some((b) => b.stand) ? [['stand', t('stStand')]] : []),
  ];
  return (
    <div className="legend">
      {items.map(([cls, label]) => (
        <span key={cls}><i className={`legend-dot legend-${cls}`} />{label}</span>
      ))}
    </div>
  );
}
