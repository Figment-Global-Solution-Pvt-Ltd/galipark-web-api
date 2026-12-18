import { useEffect, useState } from 'react';
import { CheckCircle2, FlaskConical, Loader2 } from 'lucide-react';
import { Button, Sheet } from '@/components/ui';
import { rupee } from '@/lib/format';
import { useT } from '@/store/AppStore';

const UPI_APPS = ['Google Pay', 'PhonePe', 'Paytm', 'BHIM'];

/** A pretend UPI payment: pick an app, wait a moment, done. No money moves. */
export default function PaySheet({ open, amount, host, upi, onClose, onPaid }) {
  const t = useT();
  const [step, setStep] = useState('pick'); // pick -> busy -> done

  useEffect(() => {
    if (open) setStep('pick');
  }, [open]);

  useEffect(() => {
    if (step === 'busy') {
      const timer = setTimeout(() => setStep('done'), 1600);
      return () => clearTimeout(timer);
    }
    if (step === 'done') {
      const timer = setTimeout(onPaid, 900);
      return () => clearTimeout(timer);
    }
    return undefined;
  }, [step, onPaid]);

  return (
    <Sheet open={open} onClose={step === 'pick' ? onClose : undefined} label={t('payTitle')}>
      <h2>{t('payTitle')}</h2>
      <div className="pay-amount">{rupee(amount)}</div>
      <p className="muted center">{`${host} · ${upi}`}</p>

      {step === 'pick' ? (
        <>
          <p className="small muted">{t('payWith')}</p>
          <div className="stack">
            {UPI_APPS.map((name) => (
              <button key={name} type="button" className="pay-app" onClick={() => setStep('busy')}>{name}</button>
            ))}
          </div>
          <p className="demo-note"><FlaskConical size={16} aria-hidden /> {t('payDemoNote')}</p>
          <Button variant="ghost" block onClick={onClose}>{t('later')}</Button>
        </>
      ) : null}
      {step === 'busy' ? <p className="pay-state"><Loader2 className="spin" size={26} aria-hidden /> {t('payBusy')}</p> : null}
      {step === 'done' ? <p className="pay-state ok"><CheckCircle2 size={26} aria-hidden /> {t('payDone')}</p> : null}
    </Sheet>
  );
}
