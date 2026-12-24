import { useEffect, useRef, useState } from 'react';
import { Camera, LocateFixed, Trash2 } from 'lucide-react';
import { api } from '@/api';
import { photoUrl } from '@/api/client';
import { Button, Card, Chip, Segmented } from '@/components/ui';
import { distanceM, prettyDistance } from '@/lib/geo';
import { shrinkImage } from '@/lib/photo';
import { useCatalog, useStore } from '@/store/AppStore';

const PHOTO_KINDS = [
  ['entrance', 'Entrance'],
  ['side', 'Side view'],
  ['night', 'At night'],
  ['sign', 'Sign board'],
];
const SURVEYOR_KEY = 'galipark.surveyor';

/**
 * Field survey: stand in the lane, photograph it, fill the short checklist, save.
 * Made for a phone: big buttons, the camera opens straight from the photo buttons.
 */
export default function SurveyTab() {
  const { actions } = useStore();
  const { areas } = useCatalog();
  const [lanes, setLanes] = useState([]);
  const [areaId, setAreaId] = useState(null);
  const [laneId, setLaneId] = useState(null);
  const [data, setData] = useState(null); // { surveyed, survey, photos } of the chosen lane
  const [busy, setBusy] = useState(false);
  const [me, setMe] = useState(null);
  const [movePin, setMovePin] = useState(false);
  const [error, setError] = useState('');
  const [form, setForm] = useState({ surveyor: localStorage.getItem(SURVEYOR_KEY) ?? '', widthM: '', lit: 'unsure', noParkingSign: false, fitsCar: false, fitsBike: true, entranceNote: '', notes: '' });
  const fileRef = useRef(null);
  const kindRef = useRef('entrance');

  const loadLanes = () => api.lanes().then(setLanes).catch(() => {});
  useEffect(() => { loadLanes(); }, []);

  const area = areas.find((a) => a.id === areaId) ?? areas[0];
  const areaLanes = lanes.filter((l) => l.areaId === area?.id);
  const lane = lanes.find((l) => l.id === laneId);

  const pick = async (id) => {
    setLaneId(id);
    setError('');
    setMovePin(false);
    const d = await api.laneSurvey(id);
    setData(d);
    if (d.survey) setForm((f) => ({ ...f, ...d.survey, widthM: d.survey.widthM ?? '', surveyor: f.surveyor || d.survey.surveyor }));
  };
  const set = (key, value) => setForm((f) => ({ ...f, [key]: value }));

  const findMe = () => {
    setError('');
    navigator.geolocation?.getCurrentPosition(
      (pos) => setMe({ lat: pos.coords.latitude, lng: pos.coords.longitude, accuracy: Math.round(pos.coords.accuracy) }),
      () => setError('Could not get the location. Allow location access (the site needs https).'),
      { enableHighAccuracy: true, timeout: 12000 },
    );
  };

  const chooseFile = (kind) => {
    kindRef.current = kind;
    fileRef.current?.click();
  };
  const onFile = async (event) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file || !laneId) return;
    setBusy(true);
    setError('');
    try {
      await api.addLanePhoto(laneId, kindRef.current, await shrinkImage(file));
      setData(await api.laneSurvey(laneId));
      actions.refreshCatalog().catch(() => {});
    } catch (e) {
      setError(e.message);
    }
    setBusy(false);
  };
  const removePhoto = async (id) => {
    await api.deleteLanePhoto(id).catch((e) => setError(e.message));
    setData(await api.laneSurvey(laneId));
  };

  const save = async () => {
    setBusy(true);
    setError('');
    try {
      localStorage.setItem(SURVEYOR_KEY, form.surveyor);
      await api.saveSurvey(laneId, {
        surveyor: form.surveyor, widthM: form.widthM === '' ? undefined : Number(form.widthM), lit: form.lit, noParkingSign: form.noParkingSign,
        fitsCar: form.fitsCar, fitsBike: form.fitsBike, entranceNote: form.entranceNote || undefined, notes: form.notes || undefined,
        ...(movePin && me ? { lat: me.lat, lng: me.lng } : {}),
      });
      actions.showToast('Survey saved. The lane now shows as field verified.');
      setData(await api.laneSurvey(laneId));
      loadLanes();
      actions.refreshCatalog().catch(() => {}); // so the map and booking page show the new survey
    } catch (e) {
      setError(e.message);
    }
    setBusy(false);
  };

  const away = me && lane ? distanceM(me.lat, me.lng, lane.lat, lane.lng) : null;

  return (
    <div className="stack">
      <Card className="stack">
        <h3>1. Which lane are you in?</h3>
        <div className="chips chips-scroll">{areas.map((a) => <Chip key={a.id} selected={a.id === area?.id} onClick={() => { setAreaId(a.id); setLaneId(null); setData(null); }}>{a.name}</Chip>)}</div>
        <div className="chips chips-scroll">
          {areaLanes.map((l) => <Chip key={l.id} selected={l.id === laneId} onClick={() => pick(l.id)}>{`${l.surveyed ? '✓ ' : ''}${l.name}`}</Chip>)}
        </div>
        <p className="small muted">Lane missing? Add the real lane first under "Add places" (tap the map where it is), then come back here. ✓ = already surveyed.</p>
      </Card>

      {lane ? (
        <>
          <Card className="stack">
            <h3>2. Photos</h3>
            <p className="small muted">Stand at the entrance. Take photos in landscape if you can. They are shrunk automatically.</p>
            <div className="survey-kinds">
              {PHOTO_KINDS.map(([kind, label]) => (
                <Button key={kind} variant="light" icon={Camera} disabled={busy} onClick={() => chooseFile(kind)}>{label}</Button>
              ))}
            </div>
            <input ref={fileRef} type="file" accept="image/*" capture="environment" hidden onChange={onFile} />
            <div className="survey-photos survey-photos-edit">
              {data?.photos.map((p) => (
                <div key={p.id} className="survey-thumb">
                  <img src={photoUrl(p.id)} alt={p.kind} />
                  <span>{p.kind}</span>
                  <button type="button" aria-label="Delete photo" onClick={() => removePhoto(p.id)}><Trash2 size={14} /></button>
                </div>
              ))}
            </div>
          </Card>

          <Card className="stack">
            <h3>3. Location</h3>
            <Button variant="light" icon={LocateFixed} onClick={findMe}>Use my GPS here</Button>
            {me ? (
              <>
                <p className="small">{`GPS accuracy about ${me.accuracy} m. The lane pin on the map is ${prettyDistance(away)} from you.`}</p>
                <label className="check-row"><input type="checkbox" checked={movePin} onChange={(e) => setMovePin(e.target.checked)} /> Move this lane's map pin to where I stand</label>
              </>
            ) : null}
          </Card>

          <Card className="stack">
            <h3>4. Checklist</h3>
            <label className="field"><span>Your name</span><input value={form.surveyor} onChange={(e) => set('surveyor', e.target.value)} maxLength={60} /></label>
            <label className="field"><span>Usable width between kerbs (metres)</span><input inputMode="decimal" value={form.widthM} onChange={(e) => set('widthM', e.target.value)} placeholder="for example 6.5" /></label>
            <div>
              <span className="small muted">Street light at night</span>
              <Segmented value={form.lit} onChange={(v) => set('lit', v)} options={[{ key: 'yes', label: 'Yes' }, { key: 'no', label: 'No' }, { key: 'unsure', label: 'Not sure' }]} />
            </div>
            <label className="check-row"><input type="checkbox" checked={form.fitsCar} onChange={(e) => set('fitsCar', e.target.checked)} /> Cars can park without blocking the lane (about 5.5 m wide or more)</label>
            <label className="check-row"><input type="checkbox" checked={form.fitsBike} onChange={(e) => set('fitsBike', e.target.checked)} /> Bikes can park</label>
            <label className="check-row"><input type="checkbox" checked={form.noParkingSign} onChange={(e) => set('noParkingSign', e.target.checked)} /> There IS a no-parking sign (then the lane must not be listed)</label>
            <label className="field"><span>How to enter (optional)</span><input value={form.entranceNote} onChange={(e) => set('entranceNote', e.target.value)} maxLength={160} placeholder="Enter from the pharmacy side, one way" /></label>
            <label className="field"><span>Notes (optional)</span><input value={form.notes} onChange={(e) => set('notes', e.target.value)} maxLength={400} /></label>
            {error ? <p className="form-error" role="alert">{error}</p> : null}
            <Button variant="orange" block disabled={busy || form.surveyor.trim().length < 2} onClick={save}>{data?.surveyed ? 'Update survey' : 'Save survey'}</Button>
          </Card>
        </>
      ) : null}
    </div>
  );
}
