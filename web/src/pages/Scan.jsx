import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import QrScanner from 'qr-scanner';
import { Camera, ImageUp, Keyboard } from 'lucide-react';
import { Button, PageHeader } from '@/components/ui';
import { extractCode } from '@/data/seed';
import { useStore, useT } from '@/store/AppStore';

/**
 * Scan a slot QR. Three ways in, so it works on every phone:
 *  1. live camera (needs https or localhost: browsers block the camera on plain http)
 *  2. take or choose a photo of the QR (works everywhere, also on plain http)
 *  3. type the code printed under the QR
 */
export default function Scan() {
  const t = useT();
  const navigate = useNavigate();
  const { slots } = useStore();
  const video = useRef(null);
  const scanner = useRef(null);
  const slotsRef = useRef(slots);
  const [camera, setCamera] = useState('starting'); // starting | on | blocked | none
  const [error, setError] = useState('');
  const [code, setCode] = useState('');

  useEffect(() => {
    slotsRef.current = slots;
  });

  /** Opens the booking page if the scanned text is a known slot. Returns true when it did. */
  const open = (raw) => {
    const wanted = extractCode(raw);
    if (slotsRef.current.some((s) => s.id === wanted)) {
      scanner.current?.stop();
      navigate(`/book/${wanted}`, { replace: true });
      return true;
    }
    setError(`${t('codeNotFound')}: ${wanted}`);
    return false;
  };

  useEffect(() => {
    let cancelled = false;
    async function start() {
      if (!window.isSecureContext) return setCamera('blocked');
      if (!(await QrScanner.hasCamera())) return setCamera('none');
      if (cancelled || !video.current) return;
      scanner.current = new QrScanner(video.current, (result) => open(result.data), {
        preferredCamera: 'environment',
        highlightScanRegion: true,
        highlightCodeOutline: true,
        returnDetailedScanResult: true,
        maxScansPerSecond: 8,
      });
      try {
        await scanner.current.start();
        if (!cancelled) setCamera('on');
      } catch {
        if (!cancelled) setCamera('blocked'); // permission refused or camera busy
      }
    }
    start();
    return () => {
      cancelled = true;
      scanner.current?.destroy();
      scanner.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const onPhoto = async (event) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    setError('');
    try {
      const result = await QrScanner.scanImage(file, { returnDetailedScanResult: true });
      open(result.data);
    } catch {
      setError(t('scanNoQr'));
    }
  };

  const typed = (event) => {
    event.preventDefault();
    setError('');
    open(code);
  };

  return (
    <div className="container page scan-page">
      <PageHeader title={t('scanTitle')} subtitle={t('scanHint')} />

      <div className="scan-frame">
        <video ref={video} muted playsInline className={camera === 'on' ? '' : 'hidden'} />
        {camera !== 'on' ? (
          <div className="scan-fallback">
            <Camera size={34} aria-hidden />
            <p>
              {camera === 'starting' ? t('scanStarting') : camera === 'none' ? t('scanNoCamera') : window.isSecureContext ? t('scanBlocked') : t('scanNeedsHttps')}
            </p>
          </div>
        ) : null}
      </div>

      {error ? <p className="form-error" role="alert">{error}</p> : null}

      <label className="btn btn-orange btn-block scan-photo">
        <ImageUp size={18} aria-hidden /> {t('scanPhoto')}
        <input type="file" accept="image/*" capture="environment" onChange={onPhoto} hidden />
      </label>

      <form onSubmit={typed} className="scan-code">
        <label htmlFor="slot-code"><Keyboard size={16} aria-hidden /> {t('haveCode')}</label>
        <div className="scan-code-row">
          <input id="slot-code" value={code} onChange={(e) => setCode(e.target.value)} placeholder="GP-SIT-014" autoCapitalize="characters" autoComplete="off" spellCheck="false" />
          <Button type="submit" disabled={code.trim().length < 3}>{t('continue')}</Button>
        </div>
      </form>
    </div>
  );
}
