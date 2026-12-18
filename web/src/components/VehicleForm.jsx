import { useState } from 'react';
import { Bike, CarFront } from 'lucide-react';
import { Button, Segmented } from '@/components/ui';
import Plate from '@/components/Plate';
import { errorMessage } from '@/lib/errors';
import { normPlate, validPlate } from '@/lib/format';
import { useStore, useT } from '@/store/AppStore';

/** Add a vehicle: number, optional nickname and car/bike. Saved on this device, up to 4. */
export default function VehicleForm({ defaultType = 'car', lockType, onSaved, submitLabel }) {
  const t = useT();
  const { actions } = useStore();
  const [type, setType] = useState(defaultType);
  const [number, setNumber] = useState('');
  const [nickname, setNickname] = useState('');
  const [error, setError] = useState('');

  const submit = async (event) => {
    event.preventDefault();
    const clean = normPlate(number);
    if (!validPlate(clean)) return setError(t('plateInvalid'));
    const result = await actions.addVehicle({ number: clean, nickname: nickname.trim(), type });
    if (!result.ok) return setError(errorMessage(t, result.error));
    actions.showToast(t('vehicleSaved'));
    setNumber('');
    setNickname('');
    setError('');
    return onSaved?.(result.id);
  };

  return (
    <form className="form" onSubmit={submit}>
      {lockType ? null : (
        <Segmented
          value={type}
          onChange={setType}
          options={[
            { key: 'car', label: t('car'), icon: CarFront },
            { key: 'bike', label: t('bike'), icon: Bike },
          ]}
        />
      )}
      <Plate number={normPlate(number)} size="lg" />
      <label className="field">
        <span>{t('vehicleNumber')}</span>
        <input value={number} onChange={(e) => { setNumber(e.target.value); setError(''); }} placeholder="MH31AB1234" autoCapitalize="characters" autoComplete="off" maxLength={14} />
        <small className="muted">{t('plateHint')}</small>
      </label>
      <label className="field">
        <span>{t('nickname')}</span>
        <input value={nickname} onChange={(e) => setNickname(e.target.value)} placeholder={t('nicknameHint')} maxLength={20} />
      </label>
      {error ? <p className="form-error" role="alert">{error}</p> : null}
      <Button type="submit" variant="orange" block>{submitLabel ?? t('saveVehicle')}</Button>
    </form>
  );
}
