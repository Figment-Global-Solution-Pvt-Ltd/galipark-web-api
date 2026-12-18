import { Link } from 'react-router-dom';
import { Bell, CarFront, Clock, Flame, Info, LogOut, QrCode, RotateCcw, UserPlus } from 'lucide-react';
import { PageHeader } from '@/components/ui';
import { useStore } from '@/store/AppStore';

function Action({ icon: Icon, title, body, onClick, to, danger }) {
  const inner = (
    <>
      <span className={`slot-icon ${danger ? 'slot-icon-busy' : ''}`}><Icon size={22} aria-hidden /></span>
      <span className="grow"><strong>{title}</strong><small className="muted">{body}</small></span>
    </>
  );
  return to ? <Link to={to} className="menu-row">{inner}</Link> : <button type="button" className="menu-row" onClick={onClick}>{inner}</button>;
}

/** Buttons that act like other drivers, so one screen can show the whole story in a live demo. The server runs them. */
export default function Demo() {
  const { actions, clockOffset } = useStore();
  const say = actions.showToast;
  // run a demo action, show its message, and show any error
  const run = (fn, message) => async () => {
    try { say(message(await fn())); } catch (err) { actions.fail(err); }
  };

  const allowNotifications = async () => {
    if (typeof Notification === 'undefined') return say('This browser has no notifications', 'warn');
    const result = await Notification.requestPermission();
    return say(result === 'granted' ? 'Reminders are on' : 'Reminders are blocked in browser settings', result === 'granted' ? 'ok' : 'warn');
  };

  const skipped = Math.round(clockOffset / 60000);

  return (
    <div className="container page narrow">
      <PageHeader title="Demo tools" subtitle="For the live presentation" />
      <div className="note-box">
        <Info size={20} aria-hidden />
        <p>These buttons call the server's demo tools: they act like other drivers, so one screen can show the whole story. Skipping time moves the <b>server's</b> clock for everyone.</p>
      </div>

      <h2 className="list-title">Set up</h2>
      <div className="stack">
        <Action to="/demo/qr" icon={QrCode} title="Show the demo QR codes" body="Open them on another screen and scan with the mobile app" />
        <Action icon={CarFront} title="Load sample vehicles" body="Saves three vehicles on this browser" onClick={run(actions.loadSamples, () => 'Sample vehicles loaded')} />
        <Action icon={Bell} title="Allow browser reminders" body="Needed for time-up notifications" onClick={allowNotifications} />
      </div>

      <h2 className="list-title">Act like other drivers</h2>
      <div className="stack">
        <Action icon={UserPlus} title="Another driver parks" body="A random free slot becomes occupied" onClick={run(actions.otherParks, (r) => (r.slotCode ? `Someone just parked at ${r.slotCode}` : 'No free slot left'))} />
        <Action icon={LogOut} title="Another driver leaves" body="A busy slot becomes free" onClick={run(actions.otherLeaves, (r) => (r.slotCode ? `${r.slotCode} is free again` : 'Nobody to leave'))} />
        <Action icon={Flame} title="Rush hour" body="Most free slots fill up at once" onClick={run(actions.rushHour, (r) => `${r.filled} slots filled`)} />
        <Action icon={Clock} title="Skip ahead 15 minutes" body={skipped ? `Server clock is ${skipped} min ahead` : 'See reminders and time-up without waiting'} onClick={run(() => actions.skipTime(15), () => 'Skipped 15 minutes')} />
      </div>

      <h2 className="list-title">Start again</h2>
      <div className="stack">
        <Action danger icon={RotateCcw} title="Reset demo" body="Clears this browser's vehicles and parking, and puts the clock back" onClick={run(actions.resetDemo, () => 'Demo reset')} />
      </div>
    </div>
  );
}
