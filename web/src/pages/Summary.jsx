import { useParams } from 'react-router-dom';
import { PartyPopper } from 'lucide-react';
import Plate from '@/components/Plate';
import { Button, Card, EmptyState } from '@/components/ui';
import { fmtMinutes, fmtTime, rupee } from '@/lib/format';
import { useCatalog, useStore, useT } from '@/store/AppStore';

/** Shown after "I've left". */
export default function Summary() {
  const { id } = useParams();
  const t = useT();
  const { mine, slots } = useStore();
  const { laneOf, areaOf } = useCatalog();
  const session = mine.find((m) => m.id === id);
  const slot = slots.find((s) => s.id === session?.slotId);

  if (!session || !slot) return <div className="container page"><EmptyState title={t('slotNotFound')} action={<Button to="/">{t('done')}</Button>} /></div>;

  const lane = laneOf(slot);
  const area = areaOf(slot);
  const parkedMin = Math.max(1, Math.round(((session.endedAt ?? session.endsAt) - session.startedAt) / 60000));

  return (
    <div className="container page narrow">
      <Card className="summary-card">
        <div className="alert-icon alert-ok"><PartyPopper size={32} aria-hidden /></div>
        <h1 className="center">{t('sumTitle')}</h1>
        <p className="muted center">{t('sumBody', { bay: slot.label })}</p>
        <div className="center"><Plate number={session.plate} size="lg" /></div>
        <dl className="summary">
          <div><dt>{t('sumPlace')}</dt><dd>{`${t('bay', { n: slot.label })}, ${lane?.name}, ${area?.name}`}</dd></div>
          <div><dt>{t('sumTime')}</dt><dd>{fmtMinutes(parkedMin)}</dd></div>
          <div><dt>{t('started')}</dt><dd>{fmtTime(session.startedAt)}</dd></div>
          <div className="summary-total"><dt>{t('fee')}</dt><dd>{session.fee > 0 ? rupee(session.fee) : t('freeOfCost')}</dd></div>
        </dl>
        <p className="note-line">{t('sumImpact', { place: area?.landmark })}</p>
        <Button variant="orange" block to="/">{t('done')}</Button>
      </Card>
    </div>
  );
}
