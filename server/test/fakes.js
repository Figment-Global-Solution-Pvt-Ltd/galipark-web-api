// A tiny in-memory stand-in for the database, used ONLY by the tests.
// It follows the repository contract in src/repositories/README.md, so the services can be tested before Postgres exists.
// (The real server never uses this file, and it holds no app data.)
import { conflict } from '../src/errors.js';

let counter = 0;
const nextId = (p) => `${p}_${++counter}`;

export function createFakeRepos({ slots = [], lanes = [], areas = [] } = {}) {
  const state = { slots: [...slots], vehicles: [], sessions: [], reports: [], surveys: new Map(), photos: [], holds: [], pins: new Map(), stands: new Map(), outs: [], rides: [] };

  return {
    state,
    catalog: {
      listAreas: async () => areas,
      listLanes: async ({ areaId } = {}) => lanes.filter((l) => !areaId || l.areaId === areaId),
      findLane: async (id) => lanes.find((l) => l.id === id) ?? null,
      setLaneLocation: async (id, lat, lng) => Object.assign(lanes.find((l) => l.id === id), { lat, lng }),
      findOrCreateHostLane: async ({ areaId, hostName }) => ({ id: `L-HOST-${areaId}`, areaId, name: 'Home compound', kind: 'private', host: hostName, lat: 21.1, lng: 79.0 }),
    },
    slots: {
      list: async (f = {}) => state.slots.filter((s) =>
        (!f.areaId || s.areaId === f.areaId) && (!f.vehicle || s.vehicle === f.vehicle) && (!f.kind || s.kind === f.kind) &&
        (!f.laneId || s.laneId === f.laneId) && (!f.onlyVerified || s.verified)),
      findByCode: async (code) => state.slots.find((s) => s.code === code) ?? null,
      listByOwner: async (deviceId) => state.slots.filter((s) => s.ownerDeviceId === deviceId),
      nextCode: async (areaId) => `GP-${areaId.slice(0, 3).toUpperCase()}-${301 + state.slots.length}`,
      create: async (slot) => { state.slots.push(slot); return slot; },
      update: async (code, patch) => Object.assign(state.slots.find((s) => s.code === code), patch),
    },
    vehicles: {
      listByDevice: async (d) => state.vehicles.filter((v) => v.deviceId === d),
      findById: async (d, id) => state.vehicles.find((v) => v.deviceId === d && v.id === id) ?? null,
      create: async (v) => { const row = { id: nextId('v'), createdAt: new Date(), ...v }; state.vehicles.push(row); return row; },
      remove: async (d, id) => { state.vehicles = state.vehicles.filter((v) => !(v.deviceId === d && v.id === id)); },
    },
    sessions: {
      listSince: async (since) => state.sessions.filter((s) => s.startedAt >= since),
      findById: async (id) => state.sessions.find((s) => s.id === id) ?? null,
      create: async (s) => {
        if (state.sessions.some((x) => x.slotCode === s.slotCode && x.status === 'active')) throw conflict('SLOT_NOT_FREE', 'taken');
        const row = { id: nextId('s'), status: 'active', endedAt: null, ...s };
        state.sessions.push(row);
        return row;
      },
      update: async (id, patch) => Object.assign(state.sessions.find((s) => s.id === id), patch),
      findActiveBySlot: async (c) => state.sessions.find((s) => s.slotCode === c && s.status === 'active') ?? null,
      findActiveByVehicle: async (v) => state.sessions.find((s) => s.vehicleId === v && s.status === 'active') ?? null,
      listActiveBySlots: async (codes) => state.sessions.filter((s) => s.status === 'active' && codes.includes(s.slotCode)),
      listByDevice: async (d, status) => state.sessions.filter((s) => s.deviceId === d && (!status || s.status === status)),
      listBySlotsSince: async (codes, since) => state.sessions.filter((s) => codes.includes(s.slotCode) && s.startedAt >= since),
      listActive: async () => state.sessions.filter((s) => s.status === 'active'),
      lastActivityBySlots: async (codes) => {
        const m = new Map();
        for (const s of state.sessions.filter((x) => codes.includes(x.slotCode))) {
          const at = new Date(Math.max(s.startedAt.getTime(), (s.endedAt ?? s.startedAt).getTime()));
          if (!m.has(s.slotCode) || at > m.get(s.slotCode)) m.set(s.slotCode, at);
        }
        return m;
      },
      listTouchedSince: async (since) => state.sessions.filter((s) => s.startedAt >= since || (s.endedAt && s.endedAt >= since)),
    },
    surveys: {
      find: async (laneId) => state.surveys.get(laneId) ?? null,
      save: async (s) => { state.surveys.set(s.laneId, s); return s; },
      listPhotos: async (laneId) => state.photos.filter((p) => p.laneId === laneId && (p.status ?? 'approved') === 'approved').map(({ bytes, ...meta }) => meta),
      countPhotos: async (laneId) => state.photos.filter((p) => p.laneId === laneId && (p.status ?? 'approved') === 'approved').length,
      addPhoto: async (p) => { const row = { id: nextId('p'), createdAt: new Date(), status: 'approved', ...p }; state.photos.push(row); const { bytes, ...meta } = row; return meta; },
      listPending: async () => state.photos.filter((p) => p.status === 'pending').map(({ bytes, ...meta }) => meta),
      countPendingByLane: async (laneId) => state.photos.filter((p) => p.laneId === laneId && p.status === 'pending').length,
      countPendingByDevice: async (d, since) => state.photos.filter((p) => p.submittedBy === d && p.status === 'pending' && p.createdAt >= since).length,
      approvePhoto: async (id) => { const p = state.photos.find((x) => x.id === id); if (!p) return null; p.status = 'approved'; const { bytes, ...meta } = p; return meta; },
      photoData: async (id) => state.photos.find((p) => p.id === id) ?? null,
      deletePhoto: async (id) => { const n = state.photos.length; state.photos = state.photos.filter((p) => p.id !== id); return state.photos.length < n; },
    },
    holds: {
      listActive: async (laneIds, now) => {
        const m = new Map();
        for (const h of state.holds) if (laneIds.includes(h.laneId) && !h.releasedAt && h.until > now) m.set(h.laneId, h);
        return m;
      },
      start: async (h) => {
        for (const x of state.holds) if (x.laneId === h.laneId && !x.releasedAt) x.releasedAt = h.startsAt;
        const row = { id: nextId('h'), releasedAt: null, ...h };
        state.holds.push(row);
        return row;
      },
      release: async (laneId, at) => {
        const open = state.holds.filter((x) => x.laneId === laneId && !x.releasedAt && x.until > at);
        open.forEach((x) => { x.releasedAt = at; });
        return open.length > 0;
      },
      getPinHash: async (laneId) => state.pins.get(laneId) ?? null,
      setPinHash: async (laneId, hash) => { state.pins.set(laneId, hash); },
      lanesWithPin: async () => new Set(state.pins.keys()),
    },
    stands: {
      listByLanes: async (ids) => [...state.stands.values()].filter((s) => ids.includes(s.laneId)),
      list: async () => [...state.stands.values()],
      find: async (id) => state.stands.get(id) ?? null,
      save: async (s) => { const row = { createdAt: new Date(0), ...s }; state.stands.set(s.laneId, row); return row; },
      remove: async (id) => state.stands.delete(id),
      listOut: async (ids) => state.outs.filter((o) => ids.includes(o.laneId)),
      setOut: async (laneId, autoNo, outAt) => { state.outs = state.outs.filter((o) => !(o.laneId === laneId && o.autoNo === autoNo)); state.outs.push({ laneId, autoNo, outAt }); },
      setHere: async (laneId, autoNo) => { state.outs = state.outs.filter((o) => !(o.laneId === laneId && o.autoNo === autoNo)); },
      createRide: async (r) => { const row = { id: nextId('ride'), autoNo: null, acceptedAt: null, ...r }; state.rides.push(row); return row; },
      latestRide: async (sessionId, since) => state.rides.filter((r) => r.sessionId === sessionId && r.createdAt >= since).at(-1) ?? null,
      listWaitingRides: async (laneId, since) => state.rides.filter((r) => r.laneId === laneId && !r.acceptedAt && r.createdAt >= since),
      takeRide: async (laneId, id, autoNo, at, since) => {
        const r = state.rides.find((x) => x.id === id && x.laneId === laneId && !x.acceptedAt && x.createdAt >= since);
        if (r) Object.assign(r, { autoNo, acceptedAt: at });
        return r ?? null;
      },
      rideCounts: async (laneId) => { const mine = state.rides.filter((r) => r.laneId === laneId); return { asked: mine.length, taken: mine.filter((r) => r.acceptedAt).length }; },
    },
    reports: {
      create: async (r) => { state.reports.push({ id: nextId('r'), ...r }); },
      listSince: async (codes, since) => state.reports.filter((r) => ['occupied', 'free', 'blocked', 'sign'].includes(r.reason) && codes.includes(r.slotCode) && r.createdAt >= since),
    },
  };
}

/** A clock the test can move forward. */
export function createClock(start = new Date('2026-12-19T10:00:00Z')) {
  let t = start.getTime();
  const clock = () => new Date(t);
  clock.advance = (min) => { t += min * 60000; };
  return clock;
}

export const carSlot = (over = {}) => ({
  code: 'GP-SIT-014', laneId: 'L1', areaId: 'sitabuldi', label: '14', vehicle: 'car', kind: 'public', pricePerHour: 0,
  walkMin: 3, distanceM: 225, lat: 21.14, lng: 79.08, hours: '6 AM to 11 PM', rules: ['x'], ownerDeviceId: null, upi: null,
  verified: true, active: true, ...over,
});
