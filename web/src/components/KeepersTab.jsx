import { useEffect, useState } from 'react';
import { KeyRound } from 'lucide-react';
import { api } from '@/api';
import { Button, Card, Chip } from '@/components/ui';
import { useCatalog, useStore } from '@/store/AppStore';

/** Admin > Keepers: give each lane's shopkeeper or watchman a 6-digit PIN for the "lane full" button. */
export default function KeepersTab() {
  const { actions } = useStore();
  const { areas } = useCatalog();
  const [lanes, setLanes] = useState([]);
  const [withPin, setWithPin] = useState(new Set());
  const [areaId, setAreaId] = useState(null);
  const [issued, setIssued] = useState(null); // { lane, pin } shown once

  const load = async () => {
    setLanes((await api.lanes()).filter((l) => l.kind === 'public'));
    setWithPin(new Set(await api.keeperLanes()));
  };
  useEffect(() => { load().catch(() => {}); }, []);

  const area = areas.find((a) => a.id === areaId) ?? areas[0];
  const issue = async (lane) => {
    if (withPin.has(lane.id) && !window.confirm(`${lane.name} already has a PIN. A new PIN stops the old one working. Continue?`)) return;
    try {
      const res = await api.issueKeeperPin(lane.id);
      setIssued({ lane, pin: res.pin });
      load();
    } catch (err) {
      actions.fail(err);
    }
  };

  const link = issued ? `${window.location.origin}/keeper?lane=${issued.lane.id}` : '';
  const message = issued
    ? `GaliPark: your lane "${issued.lane.name}" PIN is ${issued.pin}. When your lane is full, open ${link}, enter the PIN and tap "Lane is FULL". Tap "Space available again" when there is room. Please do not share the PIN.`
    : '';

  return (
    <div className="stack">
      <p className="muted small">The shopkeeper or watchman of a lane gets a 6-digit PIN. With it they can mark the lane FULL (cars parked without the app) for up to 4 hours. The PIN is shown once here and is not stored, only a hash of it. Giving a new PIN cancels the old one.</p>

      {issued ? (
        <Card className="stack keeper-issued">
          <strong>PIN for {issued.lane.name}</strong>
          <div className="keeper-pin">{issued.pin}</div>
          <p className="small muted">Copy the message and send it on WhatsApp. This PIN will not be shown again.</p>
          <textarea readOnly rows={4} value={message} onFocus={(e) => e.target.select()} />
          <Button small variant="light" onClick={() => navigator.clipboard?.writeText(message).then(() => actions.showToast('Message copied'))}>Copy message</Button>
        </Card>
      ) : null}

      <div className="chips chips-scroll">{areas.map((a) => <Chip key={a.id} selected={a.id === area?.id} onClick={() => setAreaId(a.id)}>{a.name}</Chip>)}</div>
      {lanes.filter((l) => l.areaId === area?.id).map((l) => (
        <Card key={l.id} className="keeper-row">
          <div><strong>{l.name}</strong><span className="small muted"> · {withPin.has(l.id) ? 'PIN set' : 'no PIN yet'}</span></div>
          <Button small variant={withPin.has(l.id) ? 'ghost' : 'orange'} icon={KeyRound} onClick={() => issue(l)}>{withPin.has(l.id) ? 'New PIN' : 'Give PIN'}</Button>
        </Card>
      ))}
    </div>
  );
}
