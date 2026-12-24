import { useRef, useState } from 'react';
import { Camera } from 'lucide-react';
import { api } from '@/api';
import { shrinkImage } from '@/lib/photo';
import { useStore, useT } from '@/store/AppStore';

/** Anyone can send a photo of a lane. It stays hidden until the team approves it (Admin > Photo review). */
export default function SuggestPhoto({ laneId }) {
  const t = useT();
  const { actions } = useStore();
  const input = useRef(null);
  const [busy, setBusy] = useState(false);

  const onFile = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setBusy(true);
    try {
      await api.suggestPhoto(laneId, await shrinkImage(file));
      actions.showToast(t('photoThanks'));
    } catch (err) {
      actions.fail(err);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="suggest-photo">
      <div>
        <strong>{t('photoAddTitle')}</strong>
        <p className="small muted">{t('photoAddBody')}</p>
      </div>
      <input ref={input} type="file" accept="image/*" capture="environment" hidden onChange={onFile} />
      <button type="button" className="confirm-btn" disabled={busy} onClick={() => input.current?.click()}><Camera size={18} aria-hidden /> {t('photoAddBtn')}</button>
    </div>
  );
}
