import { useState } from 'react';
import { Check, X } from 'lucide-react';
import { Fresh } from '@/components/ui';
import { useStore, useT } from '@/store/AppStore';

/** "Is it really free right now?" One tap from anyone nearby keeps the map honest for the next driver. */
export default function ConfirmFree({ slot, state }) {
  const t = useT();
  const { actions } = useStore();
  const [busy, setBusy] = useState(false);
  if (!['free', 'reported'].includes(state.status)) return null;

  const tell = async (reason) => {
    setBusy(true);
    try {
      const res = await actions.reportSlot(slot.id, reason);
      actions.showToast(reason === 'occupied' ? t('confirmTaken') : res?.counted === false ? t('confirmAlready') : t('confirmThanks'));
    } catch (err) {
      actions.fail(err);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="confirm-free">
      <strong>{t('confirmTitle')}</strong>
      <p className="small muted">{t('confirmBody')}</p>
      <div className="row gap">
        <button type="button" className="confirm-btn confirm-yes" disabled={busy} onClick={() => tell('free')}><Check size={18} aria-hidden /> {t('confirmYes')}</button>
        <button type="button" className="confirm-btn confirm-no" disabled={busy} onClick={() => tell('occupied')}><X size={18} aria-hidden /> {t('confirmNo')}</button>
      </div>
      {slot.confirmedAt ? <Fresh at={slot.confirmedAt} className="fresh-block" /> : null}
    </div>
  );
}
