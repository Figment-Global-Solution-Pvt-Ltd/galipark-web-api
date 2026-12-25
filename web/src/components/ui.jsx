import { Link } from 'react-router-dom';
import { AlertCircle, Ban, CheckCircle2, Clock, Flag, Hourglass, PauseCircle, Store, Timer } from 'lucide-react';
import AutoIcon from '@/components/AutoIcon';
import { STATUS_LOOK } from '@/lib/status';
import { fmtAgo } from '@/lib/format';
import { useNow, useStore, useT } from '@/store/AppStore';

// Small building blocks used on every page. Styles live in styles/components.css.

/** A button. Pass `to` to make it a link. variant: primary | orange | light | ghost | danger */
export function Button({ children, variant = 'primary', small, block, icon: Icon, to, href, className = '', ...rest }) {
  const classes = `btn btn-${variant} ${small ? 'btn-sm' : ''} ${block ? 'btn-block' : ''} ${className}`;
  const content = (
    <>
      {Icon ? <Icon size={small ? 16 : 20} aria-hidden /> : null}
      <span>{children}</span>
    </>
  );
  if (href) return <a href={href} className={classes} {...rest}>{content}</a>;
  if (to) return <Link to={to} className={classes} {...rest}>{content}</Link>;
  return <button type="button" className={classes} {...rest}>{content}</button>;
}

export function Chip({ children, selected, icon: Icon, onDark, ...rest }) {
  return (
    <button type="button" className={`chip ${selected ? 'chip-on' : ''} ${onDark ? 'chip-dark' : ''}`} aria-pressed={!!selected} {...rest}>
      {Icon ? <Icon size={16} aria-hidden /> : null}
      {children}
    </button>
  );
}

/** Two or three options in one pill, e.g. Car | Bike */
export function Segmented({ value, onChange, options, onDark }) {
  return (
    <div className={`segmented ${onDark ? 'segmented-dark' : ''}`} role="tablist">
      {options.map(({ key, label, icon: Icon }) => (
        <button key={key} type="button" role="tab" aria-selected={value === key} className={value === key ? 'seg-on' : ''} onClick={() => onChange(key)}>
          {Icon ? <Icon size={18} aria-hidden /> : null}
          {label}
        </button>
      ))}
    </div>
  );
}

export const Card = ({ children, className = '', ...rest }) => (
  <div className={`card ${className}`} {...rest}>{children}</div>
);

export const SectionTitle = ({ children, action }) => (
  <div className="section-title">
    <h2>{children}</h2>
    {action}
  </div>
);

export function EmptyState({ icon: Icon, title, body, action }) {
  return (
    <div className="empty">
      {Icon ? <div className="empty-icon"><Icon size={30} aria-hidden /></div> : null}
      <h3>{title}</h3>
      {body ? <p>{body}</p> : null}
      {action}
    </div>
  );
}

/** Page heading with an optional back link. */
export function PageHeader({ title, subtitle, right }) {
  return (
    <div className="page-header">
      <div>
        <h1>{title}</h1>
        {subtitle ? <p className="muted">{subtitle}</p> : null}
      </div>
      {right}
    </div>
  );
}

const STATUS_ICON = { free: CheckCircle2, occupied: Timer, soon: Hourglass, over: AlertCircle, reported: Flag, paused: PauseCircle, blocked: Ban, full: Store, stand: AutoIcon };

/** Status is always colour + icon + word, so it works for colour-blind users too. */
export function StatusPill({ status, probably }) {
  const t = useT();
  const look = STATUS_LOOK[status];
  const Icon = STATUS_ICON[status];
  return (
    <span className={`pill pill-${look.cls} ${probably ? 'pill-probably' : ''}`}>
      <Icon size={14} aria-hidden />
      {t(probably ? 'stProbablyFree' : look.key)}
    </span>
  );
}

/** A centred pop-up (on phones it slides up from the bottom). */
export function Sheet({ open, onClose, children, label }) {
  if (!open) return null;
  return (
    <div className="sheet-backdrop" onClick={onClose}>
      <div className="sheet" role="dialog" aria-modal="true" aria-label={label} onClick={(e) => e.stopPropagation()}>
        <div className="sheet-grip" />
        {children}
      </div>
    </div>
  );
}

/** A small pulsing "Live" badge: green while the live stream is connected, grey while we fall back to refreshing. */
export function LiveBadge() {
  const t = useT();
  const { live } = useStore();
  return (
    <span className={`live-badge ${live ? 'is-live' : ''}`} title={live ? t('liveOn') : t('liveOff')}>
      <span className="live-dot" aria-hidden />
      <span className="live-text">{live ? t('liveOn') : t('liveOff')}</span>
    </span>
  );
}

/** "Updated 5 min ago": when anyone last parked, left or reported on this slot. */
export function Fresh({ at, className = '' }) {
  const t = useT();
  const now = useNow();
  return (
    <span className={`fresh ${className}`}>
      <Clock size={12} aria-hidden /> {at ? t('updatedAt', { when: fmtAgo(t, at, now) }) : t('noActivity')}
    </span>
  );
}
