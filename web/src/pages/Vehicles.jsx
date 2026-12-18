import { useState } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import Plate from '@/components/Plate';
import VehicleForm from '@/components/VehicleForm';
import VehicleIcon from '@/components/VehicleIcon';
import { Button, Card, EmptyState, PageHeader, Sheet } from '@/components/ui';
import { MAX_VEHICLES, useStore, useT } from '@/store/AppStore';

/** Saved vehicles. Up to 4 per device, kept in the browser. */
export default function Vehicles() {
  const t = useT();
  const { vehicles, mine, actions } = useStore();
  const [removing, setRemoving] = useState(null);
  const [adding, setAdding] = useState(false);

  const parkedIds = new Set(mine.filter((m) => m.status === 'active').map((m) => m.vehicleId));
  const tryRemove = (v) => (parkedIds.has(v.id) ? actions.showToast(t('cantRemoveParked'), 'warn') : setRemoving(v));
  const remove = async () => {
    try {
      await actions.removeVehicle(removing.id);
      setRemoving(null);
      actions.showToast(t('removed'));
    } catch (err) { actions.fail(err); }
  };

  return (
    <div className="container page narrow">
      <PageHeader title={t('myVehicles')} subtitle={t('noSignIn')} />

      {vehicles.length === 0 ? <EmptyState title={t('noVehicles')} body={t('addFirstSub')} /> : null}
      <div className="stack">
        {vehicles.map((v) => (
          <Card key={v.id} className="vehicle-card">
            <span className="slot-icon"><VehicleIcon type={v.type} /></span>
            <div className="grow">
              <Plate number={v.number} />
              <p className="small muted">{v.nickname || t(v.type)}</p>
            </div>
            <button type="button" className="icon-btn" onClick={() => tryRemove(v)} aria-label={t('remove')}><Trash2 size={20} /></button>
          </Card>
        ))}
      </div>

      {vehicles.length < MAX_VEHICLES ? (
        <Button variant="light" block icon={Plus} className="mt" onClick={() => setAdding(true)}>{t('addVehicle')}</Button>
      ) : (
        <p className="muted center mt">{t('maxVehicles', { n: MAX_VEHICLES })}</p>
      )}
      <p className="note-line mt">{t('privacyNote')}</p>

      <Sheet open={adding} onClose={() => setAdding(false)} label={t('addVehicle')}>
        <h2>{t('addVehicle')}</h2>
        <VehicleForm onSaved={() => setAdding(false)} />
      </Sheet>

      <Sheet open={!!removing} onClose={() => setRemoving(null)} label={t('removeTitle')}>
        <h2>{t('removeTitle')}</h2>
        {removing ? <div className="center"><Plate number={removing.number} /></div> : null}
        <div className="row gap">
          <Button variant="ghost" block onClick={() => setRemoving(null)}>{t('cancel')}</Button>
          <Button variant="danger" block onClick={remove}>{t('remove')}</Button>
        </div>
      </Sheet>
    </div>
  );
}
