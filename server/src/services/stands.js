import { config } from '../config.js';
import { badRequest, conflict, notFound } from '../errors.js';
import { parsePeaks, standShare } from '../lib/standShare.js';
import { distanceM } from '../lib/geo.js';

const MIN = 60 * 1000;

/** Two of every three drivers must agree before a stand can be shared. */
export const agreementNeeded = (autosTotal) => Math.ceil((autosTotal * 2) / 3);

/**
 * The shared auto stand. The autos keep a place without owning the lane, drivers get the bays the autos are not using,
 * and drivers who park can call an auto, so sharing brings the stand passengers.
 */
export function createStandsService({ repos, keepers, clock }) {
  const rideSince = () => new Date(clock().getTime() - config.rules.rideWaitMin * MIN);
  const carBays = async (laneId) => (await repos.slots.list({ laneId, onlyVerified: true })).filter((s) => s.vehicle === 'car' && s.active);

  async function requireStand(laneId) {
    const stand = await repos.stands.find(laneId);
    if (!stand) throw notFound('STAND_NOT_FOUND', 'This lane has no shared auto stand');
    return stand;
  }

  /** the live picture of one stand */
  async function picture(stand) {
    const now = clock();
    const [lane, bays, outs] = await Promise.all([repos.catalog.findLane(stand.laneId), carBays(stand.laneId), repos.stands.listOut([stand.laneId])]);
    const active = await repos.sessions.listActiveBySlots(bays.map((b) => b.code));
    const parked = new Set(active.map((s) => s.slotCode));
    const share = standShare(stand, outs, now, bays.filter((b) => !parked.has(b.code)).map((b) => b.code));
    // when an auto is short of room: the first car that is due to leave
    const nextFreeAt = share.shortfall > 0 && active.length ? new Date(Math.max(now.getTime(), Math.min(...active.map((s) => s.endsAt.getTime())))) : null;
    return { lane, bays, active, share, nextFreeAt };
  }

  const summary = (stand, { lane, bays, active, share, nextFreeAt }) => ({
    laneId: stand.laneId, laneName: lane.name, areaId: lane.areaId, hint: lane.hint, name: stand.name,
    autosTotal: stand.autosTotal, autosHere: share.autosHere, agreedCount: stand.agreedCount,
    autosPerBay: stand.autosPerBay, maxBays: stand.maxBays, reserve: stand.reserve, peaks: stand.peaks, maxStayMin: stand.maxStayMin,
    inPeak: share.inPeak, peakEndsAt: share.peakEndsAt?.toISOString() ?? null,
    bays: { total: bays.length, autos: share.held.size, parked: active.length, open: bays.length - active.length - share.held.size, short: share.shortfall },
    nextFreeAt: nextFreeAt?.toISOString() ?? null,
  });

  return {
    async list() {
      const stands = await repos.stands.list();
      return Promise.all(stands.map(async (s) => ({ ...summary(s, await picture(s)), waiting: (await repos.stands.listWaitingRides(s.laneId, rideSince())).length })));
    },

    /** Public: what the stand page shows. No vehicle numbers, no device ids. */
    async get(laneId) {
      const stand = await requireStand(laneId);
      const live = await picture(stand);
      const [waiting, counts, sessions] = await Promise.all([
        repos.stands.listWaitingRides(laneId, rideSince()),
        repos.stands.rideCounts(laneId),
        repos.sessions.listBySlotsSince(live.bays.map((b) => b.code), stand.createdAt),
      ]);
      return {
        ...summary(stand, live),
        autos: Array.from({ length: stand.autosTotal }, (_, i) => ({ no: i + 1, here: !live.share.away.has(i + 1) })),
        waiting: waiting.map((r) => ({ id: r.id, createdAt: r.createdAt.toISOString() })),
        since: { parkings: sessions.length, ridesAsked: counts.asked, ridesTaken: counts.taken },
      };
    },

    /** Admin: write down the arrangement. It is refused unless it can really work and most drivers agree. */
    async save(laneId, input) {
      const lane = await repos.catalog.findLane(laneId);
      if (!lane) throw notFound('LANE_NOT_FOUND', `No lane ${laneId}`);
      if (lane.kind !== 'public') throw badRequest('STAND_PUBLIC_ONLY', 'A shared stand is only for a public lane');
      if ((await repos.surveys.find(laneId))?.noParkingSign) throw badRequest('SURVEY_CONFLICT', 'This lane has a no-parking sign, so no stand can be arranged here');
      if (parsePeaks(input.peaks) === null) throw badRequest('STAND_PEAKS', 'Write busy hours like 08:00-10:30,17:30-20:30');
      const bays = await carBays(laneId);
      if (input.maxBays >= bays.length) throw badRequest('STAND_PUBLIC_BAY', `This lane has ${bays.length} car bays. At least 1 must always stay open to the public.`);
      if (input.autosTotal > input.maxBays * input.autosPerBay) throw badRequest('STAND_TOO_SMALL', `${input.autosTotal} autos do not fit in ${input.maxBays} bays of ${input.autosPerBay}`);
      if (input.agreedCount > input.autosTotal) throw badRequest('VALIDATION_FAILED', 'More drivers agreed than there are autos');
      const need = agreementNeeded(input.autosTotal);
      if (input.agreedCount < need) throw badRequest('STAND_NOT_AGREED', `At least ${need} of the ${input.autosTotal} auto drivers must agree first`);
      await repos.stands.save({ laneId, ...input });
      return this.get(laneId);
    },

    async remove(laneId) {
      if (!(await repos.stands.remove(laneId))) throw notFound('STAND_NOT_FOUND', 'This lane has no shared auto stand');
    },

    /** An auto driver (or the stand captain) with the lane PIN: "I am here" / "I am going on a ride". */
    async setAuto(laneId, deviceId, { pin, autoNo, here }) {
      const stand = await requireStand(laneId);
      if (autoNo > stand.autosTotal) throw badRequest('AUTO_NUMBER', `Choose an auto from 1 to ${stand.autosTotal}`);
      await keepers.checkPin(laneId, deviceId, pin);
      if (here) await repos.stands.setHere(laneId, autoNo);
      else await repos.stands.setOut(laneId, autoNo, clock());
      return this.get(laneId);
    },

    /** A driver with a running parking asks the nearest stand in the same area for an auto. */
    async askRide(deviceId, sessionId) {
      const session = await repos.sessions.findById(sessionId);
      if (!session || session.deviceId !== deviceId) throw notFound('SESSION_NOT_FOUND', 'Parking session not found');
      if (session.status !== 'active') throw conflict('SESSION_ENDED', 'This parking has already ended');
      const existing = await repos.stands.latestRide(sessionId, rideSince());
      if (existing) return this.rideFor(deviceId, sessionId);

      const found = await this.nearestStand(session.slotCode);
      if (!found) throw notFound('STAND_NOT_FOUND', 'There is no auto stand near this lane');
      if (found.autosHere === 0) throw conflict('NO_AUTO', 'No auto is at the stand right now');
      await repos.stands.createRide({ laneId: found.laneId, sessionId, deviceId, createdAt: clock() });
      return this.rideFor(deviceId, sessionId);
    },

    async nearestStand(slotCode) {
      const slot = await repos.slots.findByCode(slotCode);
      const here = slot && (await repos.catalog.findLane(slot.laneId));
      if (!here) return null;
      const near = [];
      for (const stand of await repos.stands.list()) {
        const live = await picture(stand);
        if (live.lane.areaId === here.areaId) near.push({ laneId: stand.laneId, laneName: live.lane.name, name: stand.name, autosHere: live.share.autosHere, distanceM: Math.round(distanceM(here.lat, here.lng, live.lane.lat, live.lane.lng)) });
      }
      return near.sort((a, b) => (b.autosHere > 0) - (a.autosHere > 0) || a.distanceM - b.distanceM)[0] ?? null;
    },

    /** What the driver's parking screen shows: the stand nearby, and my request if I made one. */
    async rideFor(deviceId, sessionId) {
      const session = await repos.sessions.findById(sessionId);
      if (!session || session.deviceId !== deviceId) throw notFound('SESSION_NOT_FOUND', 'Parking session not found');
      const request = await repos.stands.latestRide(sessionId, rideSince());
      const stand = await this.nearestStand(session.slotCode);
      return { stand, request: request ? { id: request.id, autoNo: request.autoNo, createdAt: request.createdAt.toISOString() } : null };
    },

    /** An auto driver takes a waiting passenger, and is then away. */
    async takeRide(laneId, rideId, deviceId, { pin, autoNo }) {
      const stand = await requireStand(laneId);
      if (autoNo > stand.autosTotal) throw badRequest('AUTO_NUMBER', `Choose an auto from 1 to ${stand.autosTotal}`);
      await keepers.checkPin(laneId, deviceId, pin);
      const taken = await repos.stands.takeRide(laneId, rideId, autoNo, clock(), rideSince());
      if (!taken) throw conflict('RIDE_TAKEN', 'Another auto already took this passenger');
      await repos.stands.setOut(laneId, autoNo, clock());
      return this.get(laneId);
    },
  };
}
