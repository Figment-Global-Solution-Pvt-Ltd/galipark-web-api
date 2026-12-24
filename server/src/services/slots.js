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
    const [sessions, lastSession, reports] = await Promise.all([
      repos.sessions.listActiveBySlots(codes),
      repos.sessions.lastActivityBySlots(codes),
      repos.reports.listSince(codes, new Date(now.getTime() - (config.rules.quarantineWindowMin + config.rules.quarantineMin) * MIN)),
    ]);
    const sessionOf = new Map(sessions.map((s) => [s.slotCode, s]));
    const reportedUntil = new Map();
    const lastAt = new Map(lastSession);
    const byCode = new Map();
    for (const r of reports) {
      if (!byCode.has(r.slotCode)) byCode.set(r.slotCode, []);
      byCode.get(r.slotCode).push(r);
      if (!lastAt.has(r.slotCode) || r.createdAt > lastAt.get(r.slotCode)) lastAt.set(r.slotCode, r.createdAt);
      if (r.reason !== 'occupied') continue;
      const until = new Date(r.createdAt.getTime() + config.rules.reportMin * MIN);
      if (!reportedUntil.has(r.slotCode) || until > reportedUntil.get(r.slotCode)) reportedUntil.set(r.slotCode, until);
    }
    return slots.map((slot) => ({
      slot,
      state: { ...slotState(slot, sessionOf.get(slot.code), now, reportedUntil.get(slot.code), quarantineUntil(byCode.get(slot.code) ?? [], now)), lastActivityAt: lastAt.get(slot.code) ?? null },
    }));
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
      await repos.reports.create({ slotCode: code, deviceId, reason, createdAt: clock() });
      const [{ state }] = await withState([slot]);
      return { ok: true, markedOccupied: reason === 'occupied', slotPaused: state.status === 'blocked' };
    },
  };
}
