import { useState } from 'react';
import { Button, Sheet } from '@/components/ui';
import { useStore, useT } from '@/store/AppStore';

const REASONS = [
  { key: 'occupied', label: 'repOccupied', occupied: true },
  { key: 'blocked', label: 'repBlocked' },
  { key: 'sign', label: 'repSign' },
  { key: 'overstay', label: 'repOverstay' },
  { key: 'other', label: 'repOther' },
];

/** "Report a problem" pop-up. Saying "occupied but shows free" marks the slot busy for 30 minutes. */
export default function ReportSheet({ open, slotId, onClose }) {
  const t = useT();
  const { actions } = useStore();
  const [reason, setReason] = useState('occupied');

  const send = async () => {
    try {
      await actions.reportSlot(slotId, reason);
      actions.showToast(t('reportThanks'));
      onClose();
    } catch (err) {
      actions.fail(err);
    }
  };

  return (
    <Sheet open={open} onClose={onClose} label={t('report')}>
      <h2>{t('report')}</h2>
      <p className="muted">{t('reportBody')}</p>
      <div className="stack">
        {REASONS.map((r) => (
          <label key={r.key} className={`radio-row ${reason === r.key ? 'radio-on' : ''}`}>
            <input type="radio" name="reason" checked={reason === r.key} onChange={() => setReason(r.key)} />
            {t(r.label)}
          </label>
        ))}
      </div>
      <div className="row gap">
        <Button variant="ghost" block onClick={onClose}>{t('cancel')}</Button>
        <Button block onClick={send}>{t('sendReport')}</Button>
      </div>
    </Sheet>
  );
}
