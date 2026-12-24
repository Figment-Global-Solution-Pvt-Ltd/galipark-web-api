import { useMemo, useState } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import { Printer } from 'lucide-react';
import Logo from '@/components/Logo';
import { Button, Card, Chip, PageHeader, Segmented } from '@/components/ui';
import { qrValue } from '@/data/seed';
import { rupee } from '@/lib/format';
import { useCatalog, useStore } from '@/store/AppStore';

// Printable QR boards. The same QR works for the app and, once VITE_PUBLIC_URL is set, for a plain phone camera.
// Sizes: pole board (A3, for the pole 100-200 m before the choke point), standee (A5, for a shop counter), sticker (one bay).
const SIZES = [
  { key: 'pole', label: 'Pole board A3' },
  { key: 'standee', label: 'Standee A5' },
  { key: 'sticker', label: 'Bay sticker' },
];

const WORDS = {
  en: { head: 'Free parking in the lane ahead', sub: 'Scan to see free bays and book your time', foot: 'No app needed. Works on any phone camera.', bay: 'Bay' },
  hi: { head: 'आगे की गली में पार्किंग', sub: 'खाली जगह देखने और समय चुनने के लिए स्कैन करें', foot: 'ऐप ज़रूरी नहीं। किसी भी फ़ोन कैमरे से चलता है।', bay: 'बे' },
  mr: { head: 'पुढच्या गल्लीत पार्किंग', sub: 'रिकामी जागा पाहण्यासाठी आणि वेळ निवडण्यासाठी स्कॅन करा', foot: 'अ‍ॅप नको. कोणत्याही फोन कॅमेऱ्यावर चालते.', bay: 'बे' },
};

function Poster({ slot, lane, size, lang }) {
  const w = WORDS[lang];
  return (
    <div className={`poster poster-${size}`}>
      <Logo />
      <h2>{size === 'sticker' ? `${w.bay} ${slot.label}` : w.head}</h2>
      <QRCodeSVG value={qrValue(slot.code)} size={size === 'sticker' ? 150 : 260} level="M" />
      <strong className="poster-code">{slot.code}</strong>
      {size !== 'sticker' ? <p className="poster-sub">{w.sub}</p> : null}
      <p className="poster-meta">{`${lane?.name ?? ''} · ${w.bay} ${slot.label} · ${slot.pricePerHour > 0 ? `${rupee(slot.pricePerHour)}/h` : lang === 'en' ? 'Free' : lang === 'hi' ? 'मुफ़्त' : 'मोफत'}`}</p>
      {size !== 'sticker' ? <small className="poster-foot">{w.foot}</small> : null}
    </div>
  );
}

/** Poster studio: pick a lane, a size and a language, then print. One poster per bay of the lane. */
export default function Posters() {
  const { slots } = useStore();
  const { areas, lanes } = useCatalog();
  const [areaId, setAreaId] = useState(null);
  const [laneId, setLaneId] = useState(null);
  const [size, setSize] = useState('pole');
  const [lang, setLang] = useState('en');

  const area = areas.find((a) => a.id === areaId) ?? areas[0];
  const areaLanes = useMemo(() => lanes.filter((l) => l.areaId === area?.id), [lanes, area]);
  const lane = areaLanes.find((l) => l.id === laneId) ?? areaLanes[0];
  const bays = slots.filter((s) => s.laneId === lane?.id);
  // a pole board shows one QR for the lane (its first bay); stickers and standees: one per bay
  const shown = size === 'pole' ? bays.slice(0, 1) : bays;

  return (
    <div className="container page">
      <PageHeader title="QR poster studio" subtitle="Print boards for poles, shop counters and bays" right={<Button icon={Printer} onClick={() => window.print()} disabled={!shown.length}>Print</Button>} />
      <Card className="poster-controls">
        <div className="chips chips-scroll">{areas.map((a) => <Chip key={a.id} selected={a.id === area?.id} onClick={() => { setAreaId(a.id); setLaneId(null); }}>{a.name}</Chip>)}</div>
        <div className="chips chips-scroll">{areaLanes.map((l) => <Chip key={l.id} selected={l.id === lane?.id} onClick={() => setLaneId(l.id)}>{l.name}</Chip>)}</div>
        <Segmented value={size} onChange={setSize} options={SIZES.map((s) => ({ key: s.key, label: s.label }))} />
        <Segmented value={lang} onChange={setLang} options={[{ key: 'en', label: 'English' }, { key: 'hi', label: 'हिन्दी' }, { key: 'mr', label: 'मराठी' }]} />
      </Card>
      <div className="poster-sheet">
        {shown.map((slot) => <Poster key={slot.id} slot={slot} lane={lane} size={size} lang={lang} />)}
      </div>
      <p className="small muted center page-note">Tip: set VITE_PUBLIC_URL when building the website so these QR codes open the site on any phone camera.</p>
    </div>
  );
}
