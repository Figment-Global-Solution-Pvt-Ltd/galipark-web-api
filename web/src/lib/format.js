// Small helpers to show times, money and vehicle numbers.

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

export function uid(prefix = 'id') {
  return `${prefix}_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}`;
}

/** 1:05 PM */
export function fmtTime(ts) {
  const d = new Date(ts);
  let h = d.getHours();
  const m = d.getMinutes();
  const ampm = h >= 12 ? 'PM' : 'AM';
  h = h % 12 || 12;
  return `${h}:${String(m).padStart(2, '0')} ${ampm}`;
}

/** Today / Yesterday / 12 Dec */
export function fmtDay(ts, now) {
  const startOfDay = (x) => new Date(x.getFullYear(), x.getMonth(), x.getDate()).getTime();
  const d = new Date(ts);
  const diff = Math.round((startOfDay(new Date(now)) - startOfDay(d)) / 86400000);
  if (diff === 0) return 'Today';
  if (diff === 1) return 'Yesterday';
  return `${d.getDate()} ${MONTHS[d.getMonth()]}`;
}

/** 3725000 -> "1:02:05", 125000 -> "02:05" */
export function fmtClock(ms) {
  const total = Math.max(0, Math.ceil(ms / 1000));
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  const mm = String(m).padStart(2, '0');
  const ss = String(s).padStart(2, '0');
  return h > 0 ? `${h}:${mm}:${ss}` : `${mm}:${ss}`;
}

/** 90 -> "1 h 30 min" */
export function fmtMinutes(min) {
  if (min < 60) return `${min} min`;
  const h = Math.floor(min / 60);
  const m = min % 60;
  return m ? `${h} h ${m} min` : `${h} h`;
}

export const minutesLeft = (ms) => Math.max(0, Math.ceil(ms / 60000));

export const rupee = (n) => `₹${Math.round(n).toLocaleString('en-IN')}`;

export function calcFee(pricePerHour, minutes) {
  if (pricePerHour <= 0) return 0;
  return Math.max(1, Math.ceil((pricePerHour * minutes) / 60));
}

// ---- vehicle numbers ----

export const normPlate = (input) => input.toUpperCase().replace(/[^A-Z0-9]/g, '');

const STANDARD = /^([A-Z]{2})(\d{2})([A-Z]{1,3})(\d{4})$/; // MH31AB1234
const BH_SERIES = /^(\d{2})(BH)(\d{4})([A-Z]{1,2})$/; // 22BH1234AA

export const validPlate = (n) => STANDARD.test(n) || BH_SERIES.test(n);

export function plateParts(n) {
  const match = STANDARD.exec(n) || BH_SERIES.exec(n);
  return match ? match.slice(1) : [n];
}

export const plateFormat = (n) => plateParts(n).join(' ');

/** Other drivers only ever see a part of the number: MH 31 •• 1234 */
export function plateMask(n) {
  const p = plateParts(n);
  return p.length < 4 ? n : `${p[0]} ${p[1]} •• ${p[3]}`;
}

/** "just now" / "5 min ago" / "2 h ago" / "3 d ago" in the chosen language. `t` is the translate function from useT(). */
export function fmtAgo(t, ts, now) {
  const min = Math.max(0, Math.floor((now - ts) / 60000));
  if (min < 1) return t('agoNow');
  if (min < 60) return t('agoMin', { n: min });
  if (min < 1440) return t('agoHr', { n: Math.floor(min / 60) });
  return t('agoDay', { n: Math.floor(min / 1440) });
}
