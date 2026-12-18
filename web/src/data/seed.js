// What is left of the old hardcoded data. The areas, lanes and slots now come from the server (see src/api).
// These few items are only for the demo screens.

/** The QR stickers for the live demo. The codes exist in the database seed. */
export const DEMO_QRS = [
  { code: 'GP-SIT-014', title: 'Sitabuldi, Lane 3', note: 'Public car slot. Free to park.' },
  { code: 'GP-SIT-024', title: 'Sitabuldi, Lane 5', note: 'Public bike slot. Free to park.' },
  { code: 'GP-DHA-102', title: 'Dharampeth, Lane 7', note: 'Private car slot at ₹20 per hour. Shows the pay step.' },
  { code: 'GP-SAD-207', title: 'Sadar, Lane 2', note: 'Private bike slot at ₹10 per hour. Shows the pay step.' },
  { code: 'GP-SIT-012', title: 'Sitabuldi, Lane 3', note: 'Bonus: an occupied slot. Shows what a busy slot looks like.' },
];

/**
 * What a QR sticker holds. Once the website is hosted, set VITE_PUBLIC_URL (for example https://galipark.in) when building:
 * the sticker then holds https://galipark.in/slot/CODE, so a plain phone camera opens the website and the app also reads it.
 * Without it the sticker holds galipark://slot/CODE (the app's own link).
 */
const PUBLIC_URL = (import.meta.env.VITE_PUBLIC_URL ?? '').replace(/\/$/, '');
export const qrValue = (code) => (PUBLIC_URL ? `${PUBLIC_URL}/slot/${code}` : `galipark://slot/${code}`);

/** Pulls a slot code out of a typed or scanned value (accepts the full link or the bare code). */
export function extractCode(raw) {
  const text = raw.trim();
  const match = /(GP-[A-Z]{3}-\d{3})/i.exec(text);
  return match ? match[1].toUpperCase() : text.toUpperCase();
}

/** "Load sample vehicles" in Demo tools. */
export const SAMPLE_VEHICLES = [
  { number: 'MH31AB1234', nickname: 'Swift', type: 'car' },
  { number: 'MH49EF9087', nickname: 'Creta', type: 'car' },
  { number: 'MH31CD5678', nickname: 'Activa', type: 'bike' },
];
