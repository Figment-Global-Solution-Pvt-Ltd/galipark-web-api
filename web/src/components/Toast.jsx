import { useEffect } from 'react';
import { AlertCircle, CheckCircle2 } from 'lucide-react';
import { useStore } from '@/store/AppStore';

/** A short message at the bottom of the screen. Use actions.showToast('Saved') from any page. */
export default function Toast() {
  const { toast, actions } = useStore();
  useEffect(() => {
    if (!toast) return undefined;
    const timer = setTimeout(actions.clearToast, 2800);
    return () => clearTimeout(timer);
  }, [toast, actions]);

  if (!toast) return null;
  const Icon = toast.tone === 'warn' ? AlertCircle : CheckCircle2;
  return (
    <div className={`toast toast-${toast.tone}`} role="status">
      <Icon size={20} aria-hidden />
      {toast.text}
    </div>
  );
}
