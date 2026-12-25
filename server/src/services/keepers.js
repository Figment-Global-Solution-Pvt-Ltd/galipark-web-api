import { createHash, randomInt, timingSafeEqual } from 'node:crypto';
import { config } from '../config.js';
import { badRequest, notFound, tooMany, unauthorized } from '../errors.js';

const MIN = 60 * 1000;
export const hashPin = (laneId, pin) => createHash('sha256').update(`galipark:${laneId}:${pin}`).digest('hex');

/**
 * The shopkeeper / watchman "lane full" button.
 *
 * Why it exists: cars parked in a lane WITHOUT the app are invisible to us, so a lane can look free when it is full.
 * The person who watches the lane knows. With the lane's 6-digit PIN (Admin > Keepers gives it out) they mark the whole
 * lane FULL for 15 minutes to 4 hours. Drivers see "Lane full" and are sent elsewhere. It lapses by itself.
 * "Space again" ends it early. Someone with a booking is not affected: only free bays show as full.
 */
export function createKeepersService({ repos, clock }) {
  // wrong-PIN counter per phone and lane (in this server's memory: enough to stop guessing, resets on restart)
  const misses = new Map();

  async function requireLane(laneId) {
    const lane = await repos.catalog.findLane(laneId);
    if (!lane) throw notFound('LANE_NOT_FOUND', `No lane ${laneId}`);
    return lane;
  }

  async function checkPin(laneId, deviceId, pin) {
    const now = clock().getTime();
    const key = `${deviceId}:${laneId}`;
    const m = misses.get(key);
    if (m && m.until > now) throw tooMany('PIN_LOCKED', `Too many wrong PINs. Try again in ${Math.ceil((m.until - now) / MIN)} minutes.`);

    const stored = await repos.holds.getPinHash(laneId);
    const given = Buffer.from(hashPin(laneId, pin));
    const ok = stored && stored.length === given.length && timingSafeEqual(Buffer.from(stored), given);
    if (ok) {
      misses.delete(key);
      return;
    }
    const n = (m ? m.n : 0) + 1; // a finished lock already reset the count to 0 when it was set
    misses.set(key, n >= config.rules.pinAttempts ? { n: 0, until: now + config.rules.pinLockMin * MIN } : { n, until: 0 });
    throw unauthorized('PIN_WRONG', stored ? 'That PIN is not right.' : 'This lane has no keeper PIN yet. Ask the GaliPark team.');
  }

  return {
    checkPin, // the shared auto stand uses the same lane PIN

    /** Admin: makes a new PIN for a lane (the old one stops working). The PIN is shown once and never stored. */
    async issuePin(laneId) {
      await requireLane(laneId);
      const pin = String(randomInt(100000, 1000000));
      await repos.holds.setPinHash(laneId, hashPin(laneId, pin));
      return { laneId, pin };
    },

    /** Admin: which lanes already have a PIN. */
    async lanesWithPin() {
      return [...(await repos.holds.lanesWithPin())];
    },

    /** Keeper: mark the lane full for `minutes`. */
    async markFull(laneId, deviceId, { pin, minutes, keeper }) {
      await requireLane(laneId);
      if (minutes < config.rules.holdMinMin || minutes > config.rules.holdMaxMin) {
        throw badRequest('HOLD_MINUTES', `Choose between ${config.rules.holdMinMin} minutes and ${config.rules.holdMaxMin / 60} hours.`);
      }
      await checkPin(laneId, deviceId, pin);
      const now = clock();
      const hold = await repos.holds.start({ laneId, keeper: keeper ?? '', startsAt: now, until: new Date(now.getTime() + minutes * MIN) });
      return { ok: true, until: hold.until.toISOString() };
    },

    /** Keeper: there is space again. */
    async reopen(laneId, deviceId, { pin }) {
      await requireLane(laneId);
      await checkPin(laneId, deviceId, pin);
      return { ok: true, released: await repos.holds.release(laneId, clock()) };
    },
  };
}
