import type { Vehicle } from '@/types';

// What is left of the old hardcoded data. The areas, lanes and slots now come from the server (see src/api).
// These few items are only for the demo screens.

/** What a QR sticker holds. */
export const qrValue = (code: string) => `galipark://slot/${code}`;

export const DEMO_QRS = [
  { code: 'GP-SIT-014', title: 'Sitabuldi, Lane 3', note: 'Public car slot. Free to park.' },
  { code: 'GP-SIT-024', title: 'Sitabuldi, Lane 5', note: 'Public bike slot. Free to park.' },
  { code: 'GP-DHA-102', title: 'Dharampeth, Lane 7', note: 'Private car slot at ₹20 per hour. Shows the pay step.' },
  { code: 'GP-SAD-207', title: 'Sadar, Lane 2', note: 'Private bike slot at ₹10 per hour. Shows the pay step.' },
  { code: 'GP-SIT-012', title: 'Sitabuldi, Lane 3', note: 'Bonus: an occupied slot. Shows what a busy slot looks like.' },
];

/** Pulls a slot code out of a scanned QR (accepts the full link, a web link, or the bare code). */
export function extractCode(raw: string): string {
  const s = raw.trim();
  const m = /(GP-[A-Z]{3}-\d{3})/i.exec(s);
  return m ? m[1].toUpperCase() : s.toUpperCase();
}

/** "Load sample vehicles" in Demo tools. */
export const SAMPLE_VEHICLES: { number: string; nickname: string; type: Vehicle['type'] }[] = [
  { number: 'MH31AB1234', nickname: 'Swift', type: 'car' },
  { number: 'MH49EF9087', nickname: 'Creta', type: 'car' },
  { number: 'MH31CD5678', nickname: 'Activa', type: 'bike' },
];
