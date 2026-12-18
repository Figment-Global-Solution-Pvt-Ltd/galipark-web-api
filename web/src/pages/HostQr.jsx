import { useParams } from 'react-router-dom';
import { api } from '@/api';
import { useApi } from '@/hooks/useApi';
import { QRCodeSVG } from 'qrcode.react';
import { Printer } from 'lucide-react';
import Logo from '@/components/Logo';
import { Button, EmptyState, PageHeader } from '@/components/ui';
import { qrValue } from '@/data/seed';
import { rupee } from '@/lib/format';

/** A printable sticker for one slot. */
export default function HostQr() {
  const { id } = useParams();
  const { data: slot, error } = useApi(() => api.slot(id), [id]);
  if (error) return <div className="container page"><EmptyState title="Slot not found" body={error.message} /></div>;
  if (!slot) return <div className="loading" />;

  return (
    <div className="container page narrow">
      <PageHeader title="QR sticker" subtitle="Print it and stick it near the bay" right={<Button icon={Printer} onClick={() => window.print()}>Print</Button>} />
      <div className="sticker">
        <Logo />
        <QRCodeSVG value={qrValue(slot.code)} size={220} level="M" />
        <strong className="sticker-code">{slot.code}</strong>
        <span>{`Bay ${slot.label} · ${slot.pricePerHour > 0 ? `${rupee(slot.pricePerHour)} per hour` : 'Free'}`}</span>
        <small className="muted">Scan with the GaliPark app, or open galipark.in/slot/{slot.code}</small>
      </div>
    </div>
  );
}
