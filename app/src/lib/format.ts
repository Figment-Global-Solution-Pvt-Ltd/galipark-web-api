const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

export function uid(prefix = 'id'): string {
  return `${prefix}_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}`;
}

export function fmtTime(ts: number): string {
  const d = new Date(ts);
  let h = d.getHours();
  const m = d.getMinutes();
  const ap = h >= 12 ? 'PM' : 'AM';
  h = h % 12 || 12;
  return `${h}:${m.toString().padStart(2, '0')} ${ap}`;
}

export function fmtDay(ts: number, now: number): string {
  const d = new Date(ts);
  const n = new Date(now);
  const startOf = (x: Date) => new Date(x.getFullYear(), x.getMonth(), x.getDate()).getTime();
  const diff = Math.round((startOf(n) - startOf(d)) / 86400000);
  if (diff === 0) return 'Today';
  if (diff === 1) return 'Yesterday';
  return `${d.getDate()} ${MONTHS[d.getMonth()]}`;
}

/** 3725000 -> "1:02:05", 125000 -> "02:05" */
export function fmtClock(ms: number): string {
  const total = Math.max(0, Math.ceil(ms / 1000));
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  const mm = m.toString().padStart(2, '0');
  const ss = s.toString().padStart(2, '0');
  return h > 0 ? `${h}:${mm}:${ss}` : `${mm}:${ss}`;
}

/** 90 -> "1 h 30 min" */
export function fmtMinutes(min: number): string {
  if (min < 60) return `${min} min`;
  const h = Math.floor(min / 60);
  const m = min % 60;
  return m ? `${h} h ${m} min` : `${h} h`;
}

export function inMinutes(ms: number): number {
  return Math.max(0, Math.ceil(ms / 60000));
}

export function rupee(n: number): string {
  return `₹${Math.round(n).toLocaleString('en-IN')}`;
}

export function calcFee(pricePerHour: number, minutes: number): number {
  if (pricePerHour <= 0) return 0;
  return Math.max(1, Math.ceil((pricePerHour * minutes) / 60));
}

// ---- vehicle numbers ----

export function normPlate(input: string): string {
  return input.toUpperCase().replace(/[^A-Z0-9]/g, '');
}

const STD = /^([A-Z]{2})(\d{2})([A-Z]{1,3})(\d{4})$/;
const BH = /^(\d{2})(BH)(\d{4})([A-Z]{1,2})$/;

export function validPlate(n: string): boolean {
  return STD.test(n) || BH.test(n);
}

export function plateParts(n: string): string[] {
  const s = STD.exec(n);
  if (s) return [s[1], s[2], s[3], s[4]];
  const b = BH.exec(n);
  if (b) return [b[1], b[2], b[3], b[4]];
  return [n];
}

export function plateFormat(n: string): string {
  return plateParts(n).join(' ');
}

/** Others only ever see a partial number: MH 31 •• 1234 */
export function plateMask(n: string): string {
  const p = plateParts(n);
  if (p.length < 4) return n;
  return `${p[0]} ${p[1]} •• ${p[3]}`;
}

/** "just now" / "5 min ago" / "2 h ago" / "3 d ago" (t = translate function). */
export function fmtAgo(t: (key: any, vars?: Record<string, string | number>) => string, ts: number, now: number): string {
  const min = Math.max(0, Math.floor((now - ts) / 60000));
  if (min < 1) return t('agoNow');
  if (min < 60) return t('agoMin', { n: min });
  if (min < 1440) return t('agoHr', { n: Math.floor(min / 60) });
  return t('agoDay', { n: Math.floor(min / 1440) });
}
