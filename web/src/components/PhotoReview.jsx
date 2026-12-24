import { useEffect, useState } from 'react';
import { Check, Trash2 } from 'lucide-react';
import { api } from '@/api';
import { adminPhotoBlobUrl } from '@/api/client';
import { Button, Card } from '@/components/ui';
import { useStore } from '@/store/AppStore';

function Pending({ photo, onDone }) {
  const { actions } = useStore();
  const [src, setSrc] = useState('');
  useEffect(() => {
    let url = '';
    adminPhotoBlobUrl(photo.id).then((u) => { url = u; setSrc(u); }).catch(() => {});
    return () => url && URL.revokeObjectURL(url);
  }, [photo.id]);

  const act = async (fn, done) => {
    try {
      await fn();
      actions.showToast(done);
      onDone();
    } catch (err) {
      actions.fail(err);
    }
  };

  return (
    <Card className="review-card">
      {src ? <img src={src} alt={`Suggested photo of ${photo.laneName}`} /> : <div className="review-empty">Loading…</div>}
      <div className="review-body">
        <strong>{photo.laneName}</strong>
        <span className="small muted">{new Date(photo.createdAt).toLocaleString('en-IN')}</span>
        <div className="row gap">
          <Button small icon={Check} onClick={() => act(() => api.approvePhoto(photo.id), 'Approved. It now shows to drivers.')}>Approve</Button>
          <Button small variant="danger" icon={Trash2} onClick={() => act(() => api.deleteLanePhoto(photo.id), 'Rejected and deleted.')}>Reject</Button>
        </div>
      </div>
    </Card>
  );
}

/** Admin > Photo review: pictures suggested by local people. Look for the right lane, no faces, no number plates. */
export default function PhotoReview() {
  const [photos, setPhotos] = useState(null);
  const load = () => api.pendingPhotos().then(setPhotos).catch(() => setPhotos([]));
  useEffect(() => { load(); }, []);

  if (!photos) return <p className="muted">Loading…</p>;
  return (
    <div className="stack">
      <p className="muted small">Photos sent by local people. Approve only clear photos of the right lane. Reject faces, number plates, other places and anything unsuitable.</p>
      {photos.length === 0 ? <p>Nothing waiting. 🎉</p> : photos.map((p) => <Pending key={p.id} photo={p} onDone={load} />)}
    </div>
  );
}
