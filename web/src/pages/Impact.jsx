import { Link } from 'react-router-dom';
import { CarFront, CheckCircle2, Clock, Ruler, FlaskConical, Gauge, ShieldCheck, Timer, Users } from 'lucide-react';
import { api } from '@/api';
import Plate from '@/components/Plate';
import { Button, Card, EmptyState, PageHeader, SectionTitle } from '@/components/ui';
import { useApi } from '@/hooks/useApi';
import { useCatalog } from '@/store/AppStore';

// The before/after numbers are SAMPLE data from a simulated pilot (nothing measures them yet).
// The tiles marked "Live" come from the database.
const HOURS = [
  { h: '9 AM', before: 38, after: 31 },
  { h: '12 PM', before: 52, after: 34 },
  { h: '3 PM', before: 47, after: 30 },
  { h: '6 PM', before: 61, after: 37 },
];

function Kpi({ icon: Icon, value, label, note, good, live }) {
  return (
    <Card className="kpi">
      <Icon size={22} aria-hidden />
      <strong>{value}</strong>
      <span>{label}</span>
      <small className={good ? 'free-text' : 'muted'}>{live ? 'Live' : 'Sample'} · {note}</small>
    </Card>
  );
}

/** What NMC and the traffic police would see. Needs the admin key. */
export default function Impact() {
  const { areaOf } = useCatalog();
  const { data, error } = useApi(() => api.cityOverview(), [], { every: 8000 });
  const impact = useApi(() => api.cityImpact(), [], { every: 15000 }).data;

  if (error?.status === 401) {
    return (
      <div className="container page narrow">
        <EmptyState icon={ShieldCheck} title="City view" body="This view is for NMC and the traffic police. Sign in to the admin portal to see it." action={<Button to="/admin" variant="orange">Admin sign in</Button>} />
      </div>
    );
  }
  if (error) return <div className="container page"><EmptyState title="Could not load" body={error.message} /></div>;
  if (!data) return <div className="loading" />;

  return (
    <div className="container page">
      <PageHeader title="City impact" subtitle="What NMC and traffic police would see" />
      <div className="note-box warn">
        <FlaskConical size={22} aria-hidden />
        <p>Tiles marked <b>Live</b> are counted from the database right now. Tiles and charts marked <b>Sample</b> come from a simulated pilot: they are targets, not results.</p>
      </div>

      <div className="kpi-grid">
        <Kpi icon={Users} value={String(data.parkedNow)} label="Parked right now" note="from scans in the app" live />
        <Kpi icon={Gauge} value={`${data.utilisationPct}%`} label="Lane slots in use" note={`${data.slots.free} of ${data.slots.total} free`} live />
        <Kpi icon={Timer} value="6 min" label="Time to find parking" note="down from 14 min" good />
        <Kpi icon={CarFront} value="-32%" label="Cars on the main road kerb" note="at peak hours" good />
      </div>

      {impact ? (
        <>
          <SectionTitle>Measured in the last 30 days (live, from real parking)</SectionTitle>
          <div className="kpi-grid">
            <Kpi icon={CarFront} value={String(impact.sessions.last7Days)} label="Parkings this week" note={`${impact.sessions.last30Days} in 30 days · ${impact.drivers} drivers`} live />
            <Kpi icon={Ruler} value={`${impact.kerbMetresFreedNow} m`} label="Main-road kerb freed now" note={`${impact.kerbMetresFreedTotal} m over 30 days (estimate)`} live good />
            <Kpi icon={Clock} value={`${impact.avgStayMin} min`} label="Average stay" note={`${impact.vehicleHoursOffMainRoad} vehicle-hours off the main road`} live />
            <Kpi icon={Timer} value={impact.peakHourIst === null ? '-' : `${impact.peakHourIst % 12 || 12} ${impact.peakHourIst < 12 ? 'AM' : 'PM'}`} label="Busiest hour" note="when most drivers park" live />
          </div>
          <Card className="chart">
            <strong>Parkings by hour of the day</strong>
            <div className="hour-bars" role="img" aria-label="Parkings by hour of the day">
              {impact.byHourIst.map((b) => {
                const max = Math.max(1, ...impact.byHourIst.map((x) => x.sessions));
                return <span key={b.hour} className="hour-bar" title={`${b.hour}:00, ${b.sessions} parkings`} style={{ height: `${Math.max(4, (b.sessions / max) * 100)}%` }} />;
              })}
            </div>
            <div className="hour-axis small muted"><span>12 AM</span><span>6 AM</span><span>12 PM</span><span>6 PM</span></div>
          </Card>
          <p className="small muted mt">{impact.note}</p>
        </>
      ) : null}

      <div className="two-col">
        <div>
          <SectionTitle>Cars parked on the main road</SectionTitle>
          <Card className="chart">
            {HOURS.map((r) => (
              <div key={r.h}>
                <strong>{r.h}</strong>
                <div className="bar-row"><span className="hbar hbar-before" style={{ width: `${(r.before / 70) * 100}%` }} /><small>{r.before} before</small></div>
                <div className="bar-row"><span className="hbar hbar-after" style={{ width: `${(r.after / 70) * 100}%` }} /><small className="blue-text">{r.after} with GaliPark</small></div>
              </div>
            ))}
          </Card>
          <p className="small muted mt">Sample data.</p>
        </div>

        <div>
          <SectionTitle>Overstays to follow up (live)</SectionTitle>
          <div className="stack">
            {data.overstays.length === 0 ? <p className="muted">No vehicle is past its time right now.</p> : null}
            {data.overstays.map((s) => (
              <Card key={`${s.slotCode}-${s.startedAt}`} className="history-row">
                <div>
                  <Plate number={s.plate} masked size="sm" />
                  <p className="small muted">{`${s.slotCode} · ${areaOf(s.areaId)?.name ?? ''}`}</p>
                </div>
                <strong className="over-text">{`${s.minutesOver} min over`}</strong>
              </Card>
            ))}
          </div>

          <SectionTitle>How we measure</SectionTitle>
          <ul className="check-list">
            {[
              'Search time: from opening the app to scanning a slot.',
              'Kerb count: cars parked on the main road, counted at fixed points before and during the pilot.',
              'Lane use: booked hours divided by available hours.',
            ].map((text) => <li key={text}><CheckCircle2 size={20} aria-hidden />{text}</li>)}
          </ul>
          <p className="small muted mt"><Link to="/admin" className="blue-text">Open the admin portal</Link></p>
        </div>
      </div>
    </div>
  );
}
