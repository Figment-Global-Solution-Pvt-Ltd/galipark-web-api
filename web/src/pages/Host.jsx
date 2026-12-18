import { Link } from 'react-router-dom';
import { Info, Plus, QrCode } from 'lucide-react';
import Plate from '@/components/Plate';
import { Button, Card, EmptyState, PageHeader, SectionTitle, StatusPill } from '@/components/ui';
import VehicleIcon from '@/components/VehicleIcon';
import { api } from '@/api';
import { DEMO_HOST_NAME } from '@/api/client';
import { useApi } from '@/hooks/useApi';
import { fmtTime, rupee } from '@/lib/format';
import { useSlotState, useStore } from '@/store/AppStore';

const DAY_LETTER = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];

/** What a house owner sees: earnings, their spaces, live bookings. Only masked vehicle numbers are shown. */
export default function Host() {
  const { actions } = useStore();
  const stateOf = useSlotState();
  const dash = useApi(() => api.hostDashboard(), [], { every: 10000 });
  const spaces = useApi(() => api.hostSlots(), [], { every: 10000 });

  const toggle = async (slot) => {
    try {
      await api.hostUpdateSlot(slot.code, { active: !slot.active });
      await Promise.all([spaces.reload(), actions.refresh()]);
    } catch (err) { actions.fail(err); }
  };

  if (dash.error || spaces.error) return <div className="container page"><EmptyState title="Could not load the host dashboard" body={(dash.error ?? spaces.error).message} action={<Button onClick={() => { dash.reload(); spaces.reload(); }}>Try again</Button>} /></div>;
  if (!dash.data || !spaces.data) return <div className="loading" />;

  const { earnings, bookings } = dash.data;
  const max = Math.max(1, ...earnings.week.map((d) => d.amount));

  return (
    <div className="container page">
      <PageHeader title="Host dashboard" subtitle={DEMO_HOST_NAME} right={<Button icon={Plus} to="/host/add">List another space</Button>} />

      <div className="host-grid">
        <div className="earn-hero">
          <span className="on-dark-muted">Earned this month</span>
          <strong className="earn-num">{rupee(earnings.month)}</strong>
          <span className="earn-today">{`Today ${rupee(earnings.today)}`}</span>
          <div className="bars">
            {earnings.week.map((d, i) => (
              <div key={d.date}>
                <span className="bar" style={{ height: `${Math.max(8, (d.amount / max) * 100)}%` }} data-today={i === 6} title={rupee(d.amount)} />
                <small>{DAY_LETTER[new Date(`${d.date}T12:00:00`).getDay()]}</small>
              </div>
            ))}
          </div>
        </div>

        <div className="note-box">
          <Info size={22} aria-hidden />
          <p>Only space inside your own property can be listed, such as a driveway, compound or shop front. The public lane in front of your house is not yours to rent.</p>
        </div>
      </div>

      <SectionTitle>Your spaces</SectionTitle>
      <div className="slot-grid">
        {spaces.data.map((slot) => {
          const state = stateOf(slot);
          return (
            <Card key={slot.code} className="space-card">
              <div className="row gap">
                <span className="slot-icon"><VehicleIcon type={slot.vehicle} /></span>
                <div className="grow">
                  <strong>{`Bay ${slot.label}`}</strong>
                  <p className="small muted">{`${rupee(slot.pricePerHour)} per hour, ${slot.hours}`}</p>
                </div>
                <StatusPill status={state.status} />
              </div>
              <div className="row gap between">
                <label className="switch">
                  <input type="checkbox" checked={slot.status !== 'paused'} onChange={() => toggle({ code: slot.code, active: slot.status !== 'paused' })} />
                  <span className="switch-track" />
                  <span className="small">{slot.status !== 'paused' ? 'Open for drivers' : 'Paused'}</span>
                </label>
                <Link to={`/host/qr/${slot.code}`} className="btn btn-light btn-sm"><QrCode size={16} aria-hidden /><span>QR sticker</span></Link>
              </div>
              {state.status === 'over' ? <p className="small over-text">This vehicle has stayed past its time. You can ask the driver to move.</p> : null}
            </Card>
          );
        })}
      </div>

      <SectionTitle>Recent bookings</SectionTitle>
      {bookings.length === 0 ? <p className="muted">No bookings yet. Stick your QR near the gate to get started.</p> : null}
      <div className="slot-grid">
        {bookings.slice(0, 8).map((b, i) => (
          <Card key={`${b.slotId}-${b.startedAt}-${i}`} className="history-row">
            <div>
              <Plate number={b.plate} masked size="sm" />
              <p className="small muted">{`Bay ${b.bay ?? ''}, ${fmtTime(b.startedAt)} to ${fmtTime(b.endsAt)}`}</p>
            </div>
            <div className="right">
              <strong>{rupee(b.fee)}</strong>
              <p className={`small ${b.status === 'active' ? 'free-text' : 'muted'}`}>{b.status === 'active' ? 'Live' : 'Done'}</p>
            </div>
          </Card>
        ))}
      </div>
      <p className="center muted small page-note">Booking history for this host is demo data in the database.</p>
    </div>
  );
}
