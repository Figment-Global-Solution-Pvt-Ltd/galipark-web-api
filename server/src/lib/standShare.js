import { config } from '../config.js';

// THE rule of a shared auto stand ("Saanjha Gali"). An auto stand in a public side lane is not owned by anyone and is not
// thrown out either: autos and drivers share the lane. Bays are held for the autos that are there and released when they
// leave on a ride. Everything is worked out from the clock, like slot status, so there is no background job.

const MIN = 60 * 1000;
const DAY_MIN = 24 * 60;
const IST_OFFSET_MIN = 330;

/** "08:00-10:30,17:30-20:30" -> [[480, 630], [1050, 1230]] (minutes of the day, India time). Null when the text is wrong. */
export function parsePeaks(text) {
  if (!text?.trim()) return [];
  const out = [];
  for (const part of text.split(',')) {
    const m = /^\s*([01]\d|2[0-3]):([0-5]\d)\s*-\s*([01]\d|2[0-3]):([0-5]\d)\s*$/.exec(part);
    if (!m) return null;
    const from = Number(m[1]) * 60 + Number(m[2]);
    const to = Number(m[3]) * 60 + Number(m[4]);
    if (to <= from) return null;
    out.push([from, to]);
  }
  return out;
}

/** Are we in the stand's busy hours, when do they end, and how long until the next ones start? */
export function peakState(peaksText, now) {
  const peaks = parsePeaks(peaksText) ?? [];
  const minute = (((Math.floor(now.getTime() / MIN) + IST_OFFSET_MIN) % DAY_MIN) + DAY_MIN) % DAY_MIN;
  const current = peaks.find(([from, to]) => minute >= from && minute < to);
  const untilNext = peaks.length ? Math.min(...peaks.map(([from]) => (from - minute + DAY_MIN) % DAY_MIN || DAY_MIN)) : Infinity;
  const startOfMinute = Math.floor(now.getTime() / MIN) * MIN;
  return { inPeak: !!current, endsAt: current ? new Date(startOfMinute + (current[1] - minute) * MIN) : undefined, minsToNext: untilNext };
}

/**
 * Which autos are away? Only those whose driver said so, and only for a while. An auto nobody has said anything about is
 * counted as HERE, so a driver who never taps a button never loses their place.
 */
export function awayAutos(stand, outs, now) {
  const since = now.getTime() - config.rules.standOutMin * MIN;
  return new Set(outs.filter((o) => o.autoNo <= stand.autosTotal && o.outAt.getTime() > since).map((o) => o.autoNo));
}

/** How many bays the autos get in the busy hours (all of them fit, but never more than the agreed share). */
export const peakBays = (stand) => Math.min(stand.maxBays, Math.ceil(stand.autosTotal / stand.autosPerBay));

/**
 * The share right now.
 * `freeCodes` are the lane's car bays that nobody has booked. The first `held` of them are for autos.
 * The next ones up to the peak share are "borrowed": drivers may use them, but must leave before the busy hours.
 */
export function standShare(stand, outs, now, freeCodes) {
  const peak = peakState(stand.peaks, now);
  const away = awayAutos(stand, outs, now);
  const autosHere = stand.autosTotal - away.size;
  const full = peakBays(stand);
  // just before the busy hours there is no time left to borrow a bay, so hold the full share already
  const busy = peak.inPeak || peak.minsToNext < config.rules.standMinBorrowMin;
  const expected = autosHere === 0 ? 0 : Math.min(stand.autosTotal, autosHere + stand.reserve); // room for one auto coming back
  const needed = busy ? full : Math.min(full, Math.ceil(expected / stand.autosPerBay));

  const free = [...freeCodes].sort();
  const held = free.slice(0, needed);
  const borrowed = busy ? [] : free.slice(needed, full);
  return { autosHere, away, inPeak: peak.inPeak, peakEndsAt: peak.endsAt, minsToNext: peak.minsToNext, needed, held: new Set(held), borrowed: new Set(borrowed), shortfall: needed - held.length };
}

/** The longest stay allowed on a bay of a stand lane. A borrowed bay must also be empty again before the busy hours. */
export function stayLimit(stand, share, code) {
  return share.borrowed.has(code) ? Math.min(stand.maxStayMin, share.minsToNext) : stand.maxStayMin;
}
