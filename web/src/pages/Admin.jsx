import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Eye, EyeOff, Loader2, LogOut, MapPinned, PauseCircle, PlayCircle, Plus, ShieldCheck, Trash2 } from 'lucide-react';
import { api } from '@/api';
import { setAdminKey } from '@/api/client';
import LocationPicker from '@/components/LocationPicker';
import Plate from '@/components/Plate';
import KeepersTab from '@/components/KeepersTab';
import PhotoReview from '@/components/PhotoReview';
import SurveyTab from '@/components/SurveyTab';
import StandTab from '@/components/StandTab';
import { Button, Card, Chip, PageHeader, Segmented, Sheet, StatusPill } from '@/components/ui';
import VehicleIcon from '@/components/VehicleIcon';
import { useApi } from '@/hooks/useApi';
import { rupee } from '@/lib/format';
import { useCatalog, useSlotState, useStore } from '@/store/AppStore';

/**
 * The admin portal for the GaliPark team and NMC.
 * Add areas, lanes and slots (click the map for the location), verify or pause slots, and see the city overview.
 * It asks for the admin key (ADMIN_KEY in server/.env). If the server has no key set, it opens straight away.
 */
export default function Admin() {
  const [state, setState] = useState('checking'); // checking | locked | open
  const [key, setKey] = useState('');
  const [error, setError] = useState('');

  const check = async () => {
    try {
      await api.adminCheck();
      setState('open');
    } catch (err) {
      setState('locked');
      if (err.status !== 401) setError(err.message);
    }
  };
  useEffect(() => { check(); }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const signIn = async (event) => {
    event.preventDefault();
    setAdminKey(key.trim());
    setError('');
    try {
      await api.adminCheck();
      setState('open');
    } catch (err) {
      setAdminKey('');
      setError(err.status === 401 ? 'That key is not right.' : err.message);
    }
  };

  if (state === 'checking') return <div className="loading"><Loader2 className="spin" size={32} /></div>;

  if (state === 'locked') {
    return (
      <div className="container page narrow">
        <Card className="login-card">
          <div className="empty-icon"><ShieldCheck size={30} aria-hidden /></div>
          <h1>Admin portal</h1>
          <p className="muted">For the GaliPark team, NMC and the traffic police.</p>
          <form className="form" onSubmit={signIn}>
            <label className="field"><span>Admin key</span><input type="password" value={key} onChange={(e) => setKey(e.target.value)} autoFocus autoComplete="off" /></label>
            {error ? <p className="form-error" role="alert">{error}</p> : null}
            <Button type="submit" variant="orange" block disabled={!key.trim()}>Sign in</Button>
          </form>
          <small className="muted">Local key: the ADMIN_KEY value in server/.env</small>
        </Card>
      </div>
    );
  }
  return <Portal onSignOut={() => { setAdminKey(''); setState('locked'); }} />;
}

function Portal({ onSignOut }) {
  const [tab, setTab] = useState('slots');
  return (
    <div className="container page">
      <PageHeader title="Admin portal" subtitle="Places, slots and the city view" right={<Button variant="ghost" small icon={LogOut} onClick={onSignOut}>Sign out</Button>} />
      <Segmented value={tab} onChange={setTab} options={[
        { key: 'slots', label: 'Slots' },
        { key: 'places', label: 'Add places' },
        { key: 'survey', label: 'Field survey' },
        { key: 'photos', label: 'Photo review' },
        { key: 'keepers', label: 'Keepers' },
        { key: 'stand', label: 'Auto stand' },
        { key: 'overview', label: 'Overview' },
      ]} />
      {tab === 'slots' ? <SlotsTab /> : null}
      {tab === 'places' ? <PlacesTab /> : null}
      {tab === 'survey' ? <SurveyTab /> : null}
      {tab === 'photos' ? <PhotoReview /> : null}
      {tab === 'keepers' ? <KeepersTab /> : null}
      {tab === 'stand' ? <StandTab /> : null}
      {tab === 'overview' ? <OverviewTab /> : null}
    </div>
  );
}

// ---------- Slots: verify, pause, delete ----------

function SlotsTab() {
  const { actions } = useStore();
  const { areas, laneOf, areaOf } = useCatalog();
  const stateOf = useSlotState();
  const { data, error, reload } = useApi(() => api.adminSlots(), [], { every: 10000 });
  const [areaId, setAreaId] = useState('all');
  const [query, setQuery] = useState('');
  const [deleting, setDeleting] = useState(null);

  const rows = useMemo(
    () => (data ?? []).filter((s) => (areaId === 'all' || s.areaId === areaId) && (!query || s.code.toLowerCase().includes(query.toLowerCase()))),
    [data, areaId, query],
  );

  const change = async (code, patch) => {
    try {
      await api.adminUpdateSlot(code, patch);
      await Promise.all([reload(), actions.refresh()]);
    } catch (err) { actions.fail(err); }
  };
  const remove = async () => {
    try {
      await api.adminDeleteSlot(deleting.code);
      setDeleting(null);
      actions.showToast('Slot deleted');
      await Promise.all([reload(), actions.refresh()]);
    } catch (err) { setDeleting(null); actions.fail(err); }
  };

  if (error) return <p className="form-error">{error.message}</p>;
  if (!data) return <div className="loading"><Loader2 className="spin" size={28} /></div>;

  return (
    <div className="mt">
      <div className="admin-filters">
        <div className="chips chips-scroll">
          <Chip selected={areaId === 'all'} onClick={() => setAreaId('all')}>All areas</Chip>
          {areas.map((a) => <Chip key={a.id} selected={areaId === a.id} onClick={() => setAreaId(a.id)}>{a.name}</Chip>)}
        </div>
        <input className="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search a code, like GP-SIT" aria-label="Search slots" />
      </div>
      <p className="small muted">{rows.length} of {data.length} slots · {data.filter((s) => !s.verified).length} waiting for verification</p>

      <div className="stack">
        {rows.map((slot) => {
          const state = stateOf(slot);
          const paused = slot.status === 'paused';
          return (
            <Card key={slot.code} className="admin-row">
              <span className="slot-icon"><VehicleIcon type={slot.vehicle} /></span>
              <div className="grow">
                <strong>{slot.code}</strong>
                <p className="small muted">{areaOf(slot)?.name} · {laneOf(slot)?.name} · Bay {slot.label} · {slot.kind === 'private' ? `Private ${rupee(slot.pricePerHour)}/h` : 'Public, free'}</p>
                {state.session ? <div className="admin-plate"><Plate number={state.session.plate} masked size="sm" /></div> : null}
              </div>
              <StatusPill status={state.status} />
              <span className={`pill ${slot.verified ? 'pill-free' : 'pill-soon'}`}>{slot.verified ? 'Verified' : 'Not verified'}</span>
              <div className="admin-actions">
                <Button variant="light" small icon={slot.verified ? EyeOff : Eye} onClick={() => change(slot.code, { verified: !slot.verified })}>{slot.verified ? 'Hide' : 'Verify'}</Button>
                <Button variant="light" small icon={paused ? PlayCircle : PauseCircle} onClick={() => change(slot.code, { active: paused })}>{paused ? 'Resume' : 'Pause'}</Button>
                <button type="button" className="icon-btn" aria-label={`Delete ${slot.code}`} onClick={() => setDeleting(slot)}><Trash2 size={18} /></button>
              </div>
            </Card>
          );
        })}
      </div>

      <Sheet open={!!deleting} onClose={() => setDeleting(null)} label="Delete slot">
        <h2>Delete {deleting?.code}?</h2>
        <p className="muted">Only a slot that was never booked can be deleted. Otherwise pause it, so the booking history stays.</p>
        <div className="row gap">
          <Button variant="ghost" block onClick={() => setDeleting(null)}>Cancel</Button>
          <Button variant="danger" block onClick={remove}>Delete</Button>
        </div>
      </Sheet>
    </div>
  );
}

// ---------- Add places: area, lane, slot ----------

function PlacesTab() {
  const { actions } = useStore();
  const { areas, lanes } = useCatalog();
  const { data: allSlots, reload } = useApi(() => api.adminSlots(), []);
  const done = async (message) => {
    await Promise.all([actions.refreshCatalog(), actions.refresh(), reload()]);
    actions.showToast(message);
  };

  return (
    <div className="mt">
      <div className="places-grid">
        <AreaForm onDone={done} />
        <LaneForm areas={areas} onDone={done} />
        <SlotForm areas={areas} lanes={lanes} onDone={done} />
      </div>

      <h2 className="list-title">What exists now</h2>
      <div className="tree">
        {areas.map((area) => (
          <Card key={area.id}>
            <div className="row between"><strong><MapPinned size={16} aria-hidden /> {area.name}</strong><span className="small muted">{area.landmark}</span></div>
            <ul className="tree-lanes">
              {lanes.filter((l) => l.areaId === area.id).map((l) => {
                const count = (allSlots ?? []).filter((s) => s.laneId === l.id).length;
                return <li key={l.id}><b>{l.name}</b> <span className="muted small">· {l.kind === 'private' ? `private (${l.host})` : 'public'} · {count} slots · {l.id}</span></li>;
              })}
            </ul>
          </Card>
        ))}
      </div>
    </div>
  );
}

const num = (value) => (value === '' ? undefined : Number(value));

function AreaForm({ onDone }) {
  const { actions } = useStore();
  const [name, setName] = useState('');
  const [landmark, setLandmark] = useState('');
  const [prefix, setPrefix] = useState('');
  const [where, setWhere] = useState(null);
  const [busy, setBusy] = useState(false);

  const submit = async (event) => {
    event.preventDefault();
    if (!where) return actions.showToast('Click the map to set the area centre', 'warn');
    setBusy(true);
    try {
      await api.adminCreateArea({ name, landmark: landmark || undefined, codePrefix: prefix || undefined, ...where });
      setName(''); setLandmark(''); setPrefix(''); setWhere(null);
      await onDone('Area added');
    } catch (err) { actions.fail(err); } finally { setBusy(false); }
    return undefined;
  };

  return (
    <Card>
      <h2>1. Add an area</h2>
      <form className="form mt" onSubmit={submit}>
        <label className="field"><span>Area name</span><input value={name} onChange={(e) => setName(e.target.value)} placeholder="For example Manish Nagar" required minLength={2} /></label>
        <label className="field"><span>Main road or landmark</span><input value={landmark} onChange={(e) => setLandmark(e.target.value)} placeholder="Manish Nagar Main Road" /></label>
        <label className="field"><span>3-letter code (for slot codes like GP-MAN-301)</span><input value={prefix} onChange={(e) => setPrefix(e.target.value.toUpperCase().slice(0, 3))} placeholder="Made from the name if empty" /></label>
        <LocationPicker value={where} onChange={setWhere} />
        <Button type="submit" icon={Plus} block disabled={busy}>Add area</Button>
      </form>
    </Card>
  );
}

function LaneForm({ areas, onDone }) {
  const { actions } = useStore();
  const [areaId, setAreaId] = useState('');
  const [kind, setKind] = useState('public');
  const [name, setName] = useState('');
  const [hint, setHint] = useState('');
  const [host, setHost] = useState('');
  const [where, setWhere] = useState(null);
  const [busy, setBusy] = useState(false);
  const area = areas.find((a) => a.id === (areaId || areas[0]?.id));

  const submit = async (event) => {
    event.preventDefault();
    if (!where) return actions.showToast('Click the map to set the lane location', 'warn');
    setBusy(true);
    try {
      await api.adminCreateLane({ areaId: area.id, kind, name: name || undefined, hint: hint || undefined, hostName: kind === 'private' ? host : undefined, ...where });
      setName(''); setHint(''); setHost(''); setWhere(null);
      await onDone('Lane added');
    } catch (err) { actions.fail(err); } finally { setBusy(false); }
    return undefined;
  };

  return (
    <Card>
      <h2>2. Add a lane</h2>
      <form className="form mt" onSubmit={submit}>
        <label className="field"><span>Area</span><select value={area?.id ?? ''} onChange={(e) => setAreaId(e.target.value)}>{areas.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}</select></label>
        <Segmented value={kind} onChange={setKind} options={[{ key: 'public', label: 'Public (free)' }, { key: 'private', label: 'Private (paid)' }]} />
        <label className="field"><span>Lane name (optional)</span><input value={name} onChange={(e) => setName(e.target.value)} placeholder="Numbered automatically, like Lane 11" /></label>
        <label className="field"><span>Where is it?</span><input value={hint} onChange={(e) => setHint(e.target.value)} placeholder="Behind the main road shops" /></label>
        {kind === 'private' ? <label className="field"><span>Host name</span><input value={host} onChange={(e) => setHost(e.target.value)} placeholder="Kulkarni Residence" required /></label> : null}
        <LocationPicker value={where} onChange={setWhere} center={area} />
        <Button type="submit" icon={Plus} block disabled={busy || !area}>Add lane</Button>
      </form>
    </Card>
  );
}

function SlotForm({ areas, lanes, onDone }) {
  const { actions } = useStore();
  const [areaId, setAreaId] = useState('');
  const [laneId, setLaneId] = useState('');
  const [vehicle, setVehicle] = useState('car');
  const [label, setLabel] = useState('');
  const [price, setPrice] = useState('20');
  const [upi, setUpi] = useState('host@upi');
  const [walk, setWalk] = useState('3');
  const [dist, setDist] = useState('200');
  const [where, setWhere] = useState(null);
  const [busy, setBusy] = useState(false);

  const area = areas.find((a) => a.id === (areaId || areas[0]?.id));
  const laneChoices = lanes.filter((l) => l.areaId === area?.id);
  const lane = laneChoices.find((l) => l.id === laneId) ?? laneChoices[0];

  const submit = async (event) => {
    event.preventDefault();
    setBusy(true);
    try {
      const slot = await api.adminCreateSlot({
        laneId: lane.id, vehicle, label: label || undefined, walkMin: num(walk), distanceM: num(dist),
        ...(lane.kind === 'private' ? { pricePerHour: num(price) ?? 0, upi } : {}),
        ...(where ?? {}),
      });
      setLabel(''); setWhere(null);
      await onDone(`Slot ${slot.code} added`);
    } catch (err) { actions.fail(err); } finally { setBusy(false); }
  };

  return (
    <Card>
      <h2>3. Add a parking slot</h2>
      <form className="form mt" onSubmit={submit}>
        <label className="field"><span>Area</span><select value={area?.id ?? ''} onChange={(e) => { setAreaId(e.target.value); setLaneId(''); }}>{areas.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}</select></label>
        <label className="field"><span>Lane</span>
          <select value={lane?.id ?? ''} onChange={(e) => setLaneId(e.target.value)}>
            {laneChoices.map((l) => <option key={l.id} value={l.id}>{l.name} ({l.kind}) · {l.hint}</option>)}
          </select>
        </label>
        <Segmented value={vehicle} onChange={setVehicle} options={[{ key: 'car', label: 'Car' }, { key: 'bike', label: 'Bike' }]} />
        <label className="field"><span>Bay number (optional)</span><input value={label} onChange={(e) => setLabel(e.target.value)} placeholder="Taken from the code if empty" /></label>
        {lane?.kind === 'private' ? (
          <>
            <label className="field"><span>Price per hour (₹)</span><input type="number" min="0" value={price} onChange={(e) => setPrice(e.target.value)} /></label>
            <label className="field"><span>Host UPI id</span><input value={upi} onChange={(e) => setUpi(e.target.value)} /></label>
          </>
        ) : <p className="small muted">Public lane slots are always free for drivers.</p>}
        <div className="row gap">
          <label className="field grow"><span>Walk (min)</span><input type="number" min="0" value={walk} onChange={(e) => setWalk(e.target.value)} /></label>
          <label className="field grow"><span>Distance (m)</span><input type="number" min="0" value={dist} onChange={(e) => setDist(e.target.value)} /></label>
        </div>
        <p className="small muted">Location: click the map to place this exact bay, or leave it to use the lane's location.</p>
        <LocationPicker value={where} onChange={setWhere} center={lane ?? area} />
        <Button type="submit" icon={Plus} block disabled={busy || !lane}>Add slot</Button>
      </form>
    </Card>
  );
}

// ---------- Overview ----------

function OverviewTab() {
  const { data, error } = useApi(() => api.cityOverview(), [], { every: 8000 });
  if (error) return <p className="form-error">{error.message}</p>;
  if (!data) return <div className="loading"><Loader2 className="spin" size={28} /></div>;
  const tiles = [
    ['Slots', data.slots.total], ['Free', data.slots.free], ['Occupied', data.slots.occupied], ['Overstays', data.slots.overstay],
    ['Paused', data.slots.paused], ['In use', `${data.utilisationPct}%`],
  ];
  return (
    <div className="mt">
      <div className="kpi-grid kpi-6">
        {tiles.map(([label, value]) => <Card key={label} className="kpi"><strong>{value}</strong><span>{label}</span></Card>)}
      </div>
      <p className="mt"><Link to="/impact" className="blue-text">Open the full city impact view</Link></p>
    </div>
  );
}
