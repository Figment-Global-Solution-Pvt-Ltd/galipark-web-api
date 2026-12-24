import { config } from '../config.js';
import { notFound } from '../errors.js';
import { quarantineUntil } from '../lib/quarantine.js';
import { slotState } from '../lib/slotState.js';
import { areaDto, laneDto, slotDto } from './dto.js';

const MIN = 60 * 1000;

/**
 * Looks up slots and works out their live status.
 * Used by the driver screens (list, map, scan) and by the host and city services.
 */
export function createSlotsService({ repos, clock }) {
  /** Adds the live state to a list of slots with 2 queries (not 2 per slot). */
  async function withState(slots) {
    if (slots.length === 0) return [];
    const now = clock();
    const codes = slots.map((s) => s.code);
    const laneIds = [...new Set(slots.map((s) => s.laneId))];
    const [holds, sessions, lastSession, reports] = await Promise.all([
      repos.holds.listActive(laneIds, now),
      repos.sessions.listActiveBySlots(codes),
      repos.sessions.lastActivityBySlots(codes),
      repos.reports.listSince(codes, new Date(now.getTime() - (config.rules.quarantineWindowMin + config.rules.quarantineMin) * MIN)),
    ]);
    const sessionOf = new Map(sessions.map((s) => [s.slotCode, s]));
    const lastAt = new Map(lastSession);
    const occupiedAt = new Map(); // newest "looks free but a vehicle is there" report
    const freeAt = new Map(); // newest "yes, still free" tap
    const byCode = new Map();
    const newest = (map, code, at) => (!map.has(code) || at > map.get(code)) && map.set(code, at);
    for (const r of reports) {
      if (!byCode.has(r.slotCode)) byCode.set(r.slotCode, []);
      byCode.get(r.slotCode).push(r);
      newest(lastAt, r.slotCode, r.createdAt);
      if (r.reason === 'occupied') newest(occupiedAt, r.slotCode, r.createdAt);
      if (r.reason === 'free') newest(freeAt, r.slotCode, r.createdAt);
    }
    return slots.map((slot) => {
      // a "still free" tap that is newer than an "occupied" report cancels it: the latest word from the street wins
      const occ = occupiedAt.get(slot.code);
      const reportedUntil = occ && !(freeAt.get(slot.code) > occ) ? new Date(occ.getTime() + config.rules.reportMin * MIN) : undefined;
      const state = slotState(slot, sessionOf.get(slot.code), now, reportedUntil, quarantineUntil(byCode.get(slot.code) ?? [], now), holds.get(slot.laneId));
      // when did we last KNOW it was free: someone left, or someone tapped "still free". A lapsed "occupied" report proves nothing.
      const sessionAt = lastSession.get(slot.code);
      const confirmedAt = [sessionAt, freeAt.get(slot.code)].filter(Boolean).sort((x, y) => y - x)[0] ?? null;
      const confidence = state.status !== 'free' ? null : confirmedAt && now - confirmedAt <= config.rules.freshMin * MIN ? 'confirmed' : 'unconfirmed';
      return { slot, state: { ...state, lastActivityAt: lastAt.get(slot.code) ?? null, confirmedAt, confidence } };
    });
  }

  return {
    withState,

    async listAreas() {
      return (await repos.catalog.listAreas()).map(areaDto);
    },

    async listLanes(filter) {
      return (await repos.catalog.listLanes(filter)).map(laneDto);
    },

    /** filter: { areaId?, vehicle?, kind?, laneId? }. Only verified slots are shown to drivers. */
    async list(filter) {
      const slots = await repos.slots.list({ ...filter, onlyVerified: true });
      return (await withState(slots)).map(({ slot, state }) => slotDto(slot, state));
    },

    async getByCode(code) {
      const slot = await repos.slots.findByCode(code);
      if (!slot) throw notFound('SLOT_NOT_FOUND', `No slot with code ${code}`);
      const [{ state }] = await withState([slot]);
      return slotDto(slot, state);
    },

    /** One-tap report. "occupied" (looks free but a vehicle is there) marks the slot busy for 30 minutes. */
    async report(code, { deviceId, reason }) {
      const slot = await repos.slots.findByCode(code);
      if (!slot) throw notFound('SLOT_NOT_FOUND', `No slot with code ${code}`);
      const now = clock();
      if (reason === 'free') {
        // "Yes, still free" only counts when nobody is booked there, and once per phone per few minutes
        const [{ state }] = await withState([slot]);
        const busy = ['occupied', 'soon', 'over'].includes(state.status);
        const recent = await repos.reports.listSince([code], new Date(now.getTime() - config.rules.confirmDedupeMin * MIN));
        if (busy || recent.some((r) => r.reason === 'free' && r.deviceId === deviceId)) return { ok: true, counted: false, markedOccupied: false, slotPaused: false };
      }
      await repos.reports.create({ slotCode: code, deviceId, reason, createdAt: now });
      const [{ state }] = await withState([slot]);
      return { ok: true, counted: true, markedOccupied: reason === 'occupied', slotPaused: state.status === 'blocked' };
    },
  };
}
