import { CarFront } from 'lucide-react';
import AutoIcon from '@/components/AutoIcon';
import { useSlotState, useStore, useT } from '@/store/AppStore';

const WITH_CAR = ['occupied', 'soon', 'over'];

/** The lane as a picture: who is in each car space. Autos are drawn one by one, so the numbers can be counted by eye. */
export default function StandLane({ stand }) {
  const t = useT();
  const { slots } = useStore();
  const stateOf = useSlotState();
  const bays = slots.filter((s) => s.laneId === stand.laneId && s.vehicle === 'car').sort((a, b) => a.id.localeCompare(b.id));
  let autosLeft = stand.autosHere;

  return (
    <div className="stand-lane">
      {bays.map((bay) => {
        const status = stateOf(bay).status;
        let kind = 'free';
        let autos = 0;
        if (status === 'stand') {
          kind = 'auto';
          autos = Math.min(stand.autosPerBay, autosLeft);
          autosLeft -= autos;
        } else if (WITH_CAR.includes(status)) kind = 'car';
        return (
          <div key={bay.id} className={`lane-spot spot-${kind}`}>
            <div className="spot-icons">
              {kind === 'car' ? <CarFront size={30} aria-hidden /> : null}
              {Array.from({ length: autos }, (_, i) => <AutoIcon key={i} size={22} aria-hidden />)}
              {kind === 'auto' && autos === 0 ? <AutoIcon size={22} className="spot-ghost" aria-hidden /> : null}
            </div>
            <strong>{t(kind === 'car' ? 'wordCar' : kind === 'auto' ? 'wordAuto' : 'wordFree')}</strong>
            <small>{bay.label}</small>
          </div>
        );
      })}
    </div>
  );
}
