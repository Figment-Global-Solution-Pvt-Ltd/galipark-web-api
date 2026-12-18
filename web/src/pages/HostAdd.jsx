import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Bike, CarFront } from 'lucide-react';
import { api } from '@/api';
import { Button, Card, PageHeader, Segmented } from '@/components/ui';
import { rupee } from '@/lib/format';
import { useCatalog, useStore } from '@/store/AppStore';

/** List a space inside your own property. Shows a simple earnings estimate (price x hours x days). */
export default function HostAdd() {
  const navigate = useNavigate();
  const { actions } = useStore();
  const { areas } = useCatalog();
  const [areaId, setAreaId] = useState('dharampeth');
  const [label, setLabel] = useState('');
  const [vehicle, setVehicle] = useState('car');
  const [price, setPrice] = useState(20);
  const [hours, setHours] = useState('8 AM to 9 PM');
  const [upi, setUpi] = useState('kulkarni@upi');
  const [busy, setBusy] = useState(false);

  const estimate = price * 5 * 30; // 5 hours a day, 30 days

  const submit = async (event) => {
    event.preventDefault();
    setBusy(true);
    try {
      const slot = await api.hostCreateSlot({ areaId, label, vehicle, pricePerHour: Number(price) || 0, hours, upi });
      await actions.refresh();
      actions.showToast('Space listed');
      navigate(`/host/qr/${slot.code}`);
    } catch (err) {
      actions.fail(err);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="container page narrow">
      <PageHeader title="List a space" subtitle="Space inside your own property" />
      <Card>
        <form className="form" onSubmit={submit}>
          <Segmented value={vehicle} onChange={(v) => { setVehicle(v); setPrice(v === 'car' ? 20 : 10); }} options={[
            { key: 'car', label: 'Car', icon: CarFront },
            { key: 'bike', label: 'Bike', icon: Bike },
          ]} />
          <label className="field"><span>Area</span>
            <select value={areaId} onChange={(e) => setAreaId(e.target.value)}>{areas.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}</select>
          </label>
          <label className="field"><span>Bay name or number</span><input value={label} onChange={(e) => setLabel(e.target.value)} placeholder="For example 104" /></label>
          <label className="field"><span>Price per hour (₹)</span><input type="number" min="0" value={price} onChange={(e) => setPrice(e.target.value)} /></label>
          <label className="field"><span>Open hours</span><input value={hours} onChange={(e) => setHours(e.target.value)} /></label>
          <label className="field"><span>Your UPI ID</span><input value={upi} onChange={(e) => setUpi(e.target.value)} /></label>
          <div className="estimate">
            <small>Estimate: {rupee(price || 0)} × 5 hours a day × 30 days</small>
            <strong>{`About ${rupee(estimate)} a month`}</strong>
            <small>It is an estimate, not a promise.</small>
          </div>
          <Button type="submit" variant="orange" block disabled={busy}>List this space</Button>
        </form>
      </Card>
    </div>
  );
}
