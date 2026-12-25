import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '@/api';
import { Button, Card, Chip } from '@/components/ui';
import { useCatalog, useStore } from '@/store/AppStore';

const EMPTY = { name: '', autosTotal: '12', autosPerBay: '2', maxBays: '4', reserve: '1', peaks: '08:00-10:30,17:30-20:30', maxStayMin: '60', agreedCount: '0' };

const FIELDS = [
  ['name', 'Name of the stand', 'text'],
  ['autosTotal', 'How many autos use this lane', 'number'],
  ['autosPerBay', 'Autos that fit in one car bay (measure it on the spot)', 'number'],
  ['maxBays', 'Most car bays the autos get (at least 1 stays public)', 'number'],
  ['reserve', 'Spare places kept for autos coming back', 'number'],
  ['peaks', 'Busy hours, India time (the autos get their full share)', 'text'],
  ['maxStayMin', 'Longest stay for a driver, minutes', 'number'],
  ['agreedCount', 'How many of the auto drivers agreed (2 of every 3 are needed)', 'number'],
];

/** Admin > Auto stand: write down the arrangement between an unofficial auto stand and the lane. */
export default function StandTab() {
  const { actions } = useStore();
  const { areas, lanes } = useCatalog();
  const [areaId, setAreaId] = useState(null);
  const [laneId, setLaneId] = useState(null);
  const [stands, setStands] = useState([]);
  const [form, setForm] = useState(EMPTY);

  const load = () => api.stands().then(setStands).catch(() => {});
  useEffect(() => { load(); }, []);

  const area = areas.find((a) => a.id === areaId) ?? areas[0];
  const areaLanes = lanes.filter((l) => l.areaId === area?.id && l.kind === 'public');
  const current = stands.find((s) => s.laneId === laneId);

  const pick = (id) => {
    setLaneId(id);
    const s = stands.find((x) => x.laneId === id);
    setForm(s ? Object.fromEntries(Object.keys(EMPTY).map((k) => [k, String(s[k])])) : EMPTY);
  };

  const act = async (call, message) => {
    try {
      await call();
      await Promise.all([load(), actions.refresh()]);
      actions.showToast(message);
    } catch (err) {
      actions.fail(err);
    }
  };
  const save = (event) => {
    event.preventDefault();
    const body = Object.fromEntries(Object.entries(form).map(([k, v]) => [k, k === 'name' || k === 'peaks' ? v : Number(v)]));
    act(() => api.saveStand(laneId, body), 'Arrangement saved');
  };

  return (
    <div className="stack mt">
      <p className="muted small">For a public lane where autos already wait. Talk to the drivers first and write down only what they agreed to. This is not ownership of the lane, and it does not replace permission from the traffic police or NMC.</p>
      <div className="chips chips-scroll">{areas.map((a) => <Chip key={a.id} selected={a.id === area?.id} onClick={() => { setAreaId(a.id); setLaneId(null); }}>{a.name}</Chip>)}</div>
      <div className="chips chips-scroll">{areaLanes.map((l) => <Chip key={l.id} selected={l.id === laneId} onClick={() => pick(l.id)}>{`${stands.some((s) => s.laneId === l.id) ? '✓ ' : ''}${l.name}`}</Chip>)}</div>

      {laneId ? (
        <Card>
          <form className="form" onSubmit={save}>
            {FIELDS.map(([key, label, type]) => (
              <label key={key} className="field"><span>{label}</span><input type={type} value={form[key]} onChange={(e) => setForm((f) => ({ ...f, [key]: e.target.value }))} /></label>
            ))}
            <Button type="submit" variant="orange" block>{current ? 'Update arrangement' : 'Save arrangement'}</Button>
          </form>
          {current ? (
            <div className="row gap wrap mt">
              <Link to={`/stand?lane=${laneId}`} className="blue-text">Open the stand page</Link>
              <Button small variant="danger" onClick={() => window.confirm('End this shared stand? All its bays become ordinary bays.') && act(() => api.removeStand(laneId), 'Stand removed')}>End arrangement</Button>
            </div>
          ) : null}
          <p className="small muted mt">The stand uses the lane's PIN. Give it under Keepers and hand it to the stand captain.</p>
        </Card>
      ) : null}
    </div>
  );
}
