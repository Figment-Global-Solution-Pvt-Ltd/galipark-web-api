import { Link } from 'react-router-dom';
import { BarChart3, CarFront, Radio, Store, ChevronRight, Home, Languages, ShieldCheck, Wrench } from 'lucide-react';
import AutoIcon from '@/components/AutoIcon';
import { Card, PageHeader } from '@/components/ui';
import { LANGUAGES } from '@/i18n';
import { useStore, useT } from '@/store/AppStore';

/** Language and shortcuts to everything that is not in the main tabs. */
export default function Profile() {
  const t = useT();
  const { lang, vehicles, demoMode, actions } = useStore();

  const items = [
    { to: '/vehicles', icon: CarFront, title: t('myVehicles'), body: `${vehicles.length} / 4` },
    { to: '/host', icon: Home, title: t('earnTitle'), body: t('earnBody') },
    { to: '/keeper', icon: Store, title: t('keeperTitle'), body: t('keeperBody') },
    { to: '/stand', icon: AutoIcon, title: t('standTitle'), body: t('standBody') },
    { to: '/live', icon: Radio, title: t('liveCityTitle'), body: t('liveCityBody') },
    { to: '/impact', icon: BarChart3, title: t('impactTitle'), body: t('impactBody') },
    { to: '/admin', icon: ShieldCheck, title: 'Admin portal', body: 'Add places and slots, verify, pause' },
    { to: '/posters', icon: ShieldCheck, title: 'QR poster studio', body: 'Print pole boards, standees and bay stickers' },
    ...(demoMode ? [{ to: '/demo', icon: Wrench, title: t('demoTitle'), body: t('demoBody') }] : []),
  ];

  return (
    <div className="container page narrow">
      <PageHeader title={t('guest')} subtitle={t('noSignIn')} />

      <Card>
        <div className="step-title"><Languages size={20} aria-hidden /> {t('language')}</div>
        <div className="chips">
          {LANGUAGES.map((l) => (
            <button key={l.code} type="button" className={`chip ${lang === l.code ? 'chip-on' : ''}`} onClick={() => actions.setLang(l.code)}>{l.label}</button>
          ))}
        </div>
      </Card>

      <div className="stack mt">
        {items.map(({ to, icon: Icon, title, body }) => (
          <Link key={to} to={to} className="menu-row">
            <span className="slot-icon"><Icon size={22} aria-hidden /></span>
            <span className="grow"><strong>{title}</strong><small className="muted">{body}</small></span>
            <ChevronRight size={20} aria-hidden />
          </Link>
        ))}
      </div>
    </div>
  );
}
