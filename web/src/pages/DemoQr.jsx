import { QRCodeSVG } from 'qrcode.react';
import { Printer } from 'lucide-react';
import { Button, Card, PageHeader } from '@/components/ui';
import { DEMO_QRS, qrValue } from '@/data/seed';

/** QR codes to print or show on a second screen during the live demo. */
export default function DemoQr() {
  return (
    <div className="container page">
      <PageHeader title="Demo QR codes" subtitle="Scan them with the mobile app" right={<Button icon={Printer} onClick={() => window.print()}>Print</Button>} />
      <div className="qr-grid">
        {DEMO_QRS.map((q) => (
          <Card key={q.code} className="qr-card">
            <QRCodeSVG value={qrValue(q.code)} size={170} level="M" />
            <strong className="sticker-code">{q.code}</strong>
            <span>{q.title}</span>
            <small className="muted">{q.note}</small>
          </Card>
        ))}
      </div>
    </div>
  );
}
