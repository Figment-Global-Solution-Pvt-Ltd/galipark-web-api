import { useEffect, useRef } from 'react';
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { Bell, CircleUserRound, Compass, Loader2, Map, PlusCircle, Ticket, WifiOff } from 'lucide-react';
import Logo from '@/components/Logo';
import Toast from '@/components/Toast';
import useStandNews from '@/hooks/useStandNews';
import { Button, LiveBadge, Sheet } from '@/components/ui';
import { LANGUAGES, translate } from '@/i18n';
import { fmtMinutes } from '@/lib/format';
import { warnMs } from '@/lib/status';
import { useCatalog, useNow, useStore, useT } from '@/store/AppStore';

/** The frame around every page: top bar on big screens, tab bar on phones. */
export default function Layout() {
  const t = useT();
  const { pathname } = useLocation();
  const { lang, status, actions } = useStore();

  useSessionWatcher();
  useStandNews();

  // new page, start at the top
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname]);

  const links = [
    { to: '/', label: t('tabHome'), icon: Compass, end: true },
    { to: '/map', label: t('tabMap'), icon: Map },
    { to: '/book', label: t('tabBook'), icon: PlusCircle, main: true },
    { to: '/parking', label: t('tabParking'), icon: Ticket },
    { to: '/profile', label: t('tabProfile'), icon: CircleUserRound },
  ];
  // the dark timer page hides the bottom bar so nothing distracts from the countdown
  const hideTabs = pathname.startsWith('/session/') || pathname.startsWith('/summary/');

  return (
    <div className="app">
      <header className="topbar">
        <div className="topbar-inner">
          <NavLink to="/" aria-label="GaliPark home"><Logo /></NavLink>
          <nav className="topnav" aria-label="Main">
            {links.map(({ to, label, end, main }) => (
              <NavLink key={to} to={to} end={end} className={main ? 'topnav-main' : ''}>{label}</NavLink>
            ))}
            <NavLink to="/live">{t('liveCityTitle')}</NavLink>
            <NavLink to="/stand">{t('standNav')}</NavLink>
            <NavLink to="/host">Host</NavLink>
            <NavLink to="/impact">City impact</NavLink>
            <NavLink to="/admin">Admin</NavLink>
          </nav>
          <LiveBadge />
          <select className="lang-select" value={lang} onChange={(e) => actions.setLang(e.target.value)} aria-label={t('language')}>
            {LANGUAGES.map((l) => <option key={l.code} value={l.code}>{l.label}</option>)}
          </select>
        </div>
      </header>

      <main className="main">
        {status === 'loading' ? <div className="loading"><Loader2 className="spin" size={32} aria-hidden /></div> : null}
        {status === 'offline' ? (
          <div className="container page narrow">
            <div className="empty">
              <div className="empty-icon"><WifiOff size={30} aria-hidden /></div>
              <h3>Cannot reach the GaliPark server</h3>
              <p>Start the API (<code>cd server &amp;&amp; npm run dev</code>) and check that Postgres is running.</p>
              <Button variant="orange" onClick={actions.refresh}>Try again</Button>
            </div>
          </div>
        ) : null}
        {status === 'ready' ? <Outlet /> : null}
      </main>

      {hideTabs ? null : (
        <nav className="tabbar" aria-label="Main">
          {links.map(({ to, label, icon: Icon, end, main }) => (
            <NavLink key={to} to={to} end={end} className={main ? 'tab-main' : ''}>
              <Icon size={main ? 26 : 22} aria-hidden />
              <span>{label}</span>
            </NavLink>
          ))}
        </nav>
      )}

      <AlertSheet />
      <Toast />
    </div>
  );
}

// ---------- reminders ----------

const ALERTED_KEY = 'galipark.alerted';
const loadAlerted = () => {
  try { return new Set(JSON.parse(localStorage.getItem(ALERTED_KEY) ?? '[]')); } catch { return new Set(); }
};

/**
 * Watches my running sessions. When time is nearly up, or over, it raises an alert once
 * (and a browser notification if you allowed them in Demo tools). Extending the time makes a new alert possible.
 */
function useSessionWatcher() {
  const now = useNow();
  const { mine, lang, slots, actions } = useStore();
  const alerted = useRef(loadAlerted());

  useEffect(() => {
    for (const s of mine) {
      if (s.status !== 'active') continue;
      const remaining = s.endsAt - now;
      const kind = remaining <= 0 ? 'expired' : remaining <= warnMs(s) ? 'warn' : null;
      if (!kind) continue;
      const key = `${s.id}:${s.endsAt}:${kind}`;
      if (alerted.current.has(key)) continue;
      alerted.current.add(key);
      localStorage.setItem(ALERTED_KEY, JSON.stringify([...alerted.current].slice(-50)));
      actions.flag(s.id, kind);
      browserNotify(lang, kind === 'expired' ? 'End' : 'Warn', s, slots);
    }
  }, [now, mine, lang, slots, actions]);
}

function browserNotify(lang, kind, session, slots) {
  if (typeof Notification === 'undefined' || Notification.permission !== 'granted') return;
  const bay = slots.find((s) => s.id === session.slotId)?.label ?? '';
  const vars = { bay, plate: session.plate };
  new Notification(translate(lang, `notif${kind}Title`, vars), { body: translate(lang, `notif${kind}Body`, vars) });
}

/** The pop-up that says "time is almost up" or "your time is up". */
function AlertSheet() {
  const t = useT();
  const navigate = useNavigate();
  const now = useNow();
  const { laneOf } = useCatalog();
  const { alert, mine, slots, actions } = useStore();
  const session = alert ? mine.find((m) => m.id === alert.sessionId) : null;
  if (!alert || !session || session.status !== 'active') return null;

  const slot = slots.find((s) => s.id === session.slotId);
  const expired = alert.kind === 'expired';
  const minsLeft = Math.max(1, Math.round((session.endsAt - now) / 60000));

  const extend = async (min) => {
    try {
      await actions.extendSession(session.id, min);
      actions.dismissAlert();
      actions.showToast(t('extended', { n: fmtMinutes(min) }));
    } catch (err) { actions.fail(err); }
  };
  const leave = async () => {
    try {
      await actions.endSession(session.id);
      actions.dismissAlert();
      navigate(`/summary/${session.id}`);
    } catch (err) { actions.fail(err); }
  };

  return (
    <Sheet open onClose={actions.dismissAlert} label={t(expired ? 'alertEndTitle' : 'alertWarnTitle')}>
      <div className={`alert-icon ${expired ? 'alert-over' : 'alert-warn'}`}><Bell size={30} aria-hidden /></div>
      <h2 className="center">{t(expired ? 'alertEndTitle' : 'alertWarnTitle')}</h2>
      <p className="muted center">
        {expired ? t('alertEndBody', { bay: slot?.label }) : t('alertWarnBody', { bay: slot?.label, n: minsLeft })}
      </p>
      <p className="muted small center">{laneOf(slot)?.name}</p>
      <div className="row gap">
        <Button variant="light" block onClick={() => extend(30)}>{t('extendBy', { n: 30 })}</Button>
        <Button block onClick={leave}>{t('imLeaving')}</Button>
      </div>
      <Button variant="ghost" block onClick={actions.dismissAlert}>{t('later')}</Button>
    </Sheet>
  );
}
