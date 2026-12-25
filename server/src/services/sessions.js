import { config } from '../config.js';
import { badRequest, conflict, notFound } from '../errors.js';
import { calcFee } from '../lib/fee.js';
import { peakState } from '../lib/standShare.js';
import { sessionDto } from './dto.js';

const MIN = 60 * 1000;

/**
 * A parking session: scan -> register -> timer -> release.
 * "Free" is never stored. A slot is free when no active session sits on it.
 */
export function createSessionsService({ repos, slotsService, clock }) {
  /** Finds a session and checks it belongs to this device (someone else's session looks like "not found"). */
  async function ownSession(deviceId, id) {
    const session = await repos.sessions.findById(id);
    if (!session || session.deviceId !== deviceId) throw notFound('SESSION_NOT_FOUND', 'Parking session not found');
    return session;
  }

  const assertActive = (session) => {
    if (session.status !== 'active') throw conflict('SESSION_ENDED', 'This parking has already ended');
  };

  return {
    /** Start parking. Everything that can go wrong has its own error code. */
    async start(deviceId, { slotCode, vehicleId, durationMin }) {
      if (durationMin < config.rules.minDurationMin || durationMin > config.rules.maxDurationMin) {
        throw badRequest('DURATION_INVALID', `Choose between ${config.rules.minDurationMin} and ${config.rules.maxDurationMin} minutes`);
      }

      const slot = await repos.slots.findByCode(slotCode);
      if (!slot || !slot.verified) throw notFound('SLOT_NOT_FOUND', `No slot with code ${slotCode}`);

      const vehicle = await repos.vehicles.findById(deviceId, vehicleId);
      if (!vehicle) throw notFound('VEHICLE_NOT_FOUND', 'Vehicle not found');
      if (vehicle.type !== slot.vehicle) {
        throw conflict('VEHICLE_TYPE_MISMATCH', slot.vehicle === 'car' ? 'This slot is for cars only' : 'This slot is for bikes only');
      }
      if (await repos.sessions.findActiveByVehicle(vehicle.id)) throw conflict('VEHICLE_PARKED', 'This vehicle is already parked somewhere');

      const current = await slotsService.getByCode(slotCode);
      if (current.status === 'full') throw conflict('LANE_FULL', 'The shopkeeper says this lane is full right now. Please pick another lane.');
      if (current.status === 'stand') throw conflict('STAND_HELD', 'This bay is kept for the autos of the stand right now. Please pick another bay.');
      if (current.status === 'free' && current.stand && durationMin > current.stand.maxStayMin) {
        throw conflict('STAND_LIMIT', `This lane is shared with an auto stand. You can stay up to ${current.stand.maxStayMin} minutes on this bay.`);
      }
      if (current.status !== 'free') throw conflict('SLOT_NOT_FREE', 'Someone just took this slot. Please pick another.');

      const now = clock();
      const fee = calcFee(slot.pricePerHour, durationMin);
      const session = await repos.sessions.create({
        deviceId,
        slotCode,
        vehicleId: vehicle.id,
        plate: vehicle.number,
        vehicleType: vehicle.type,
        startedAt: now,
        endsAt: new Date(now.getTime() + durationMin * MIN),
        durationMin,
        fee,
        paid: fee === 0, // free slots need no payment
      });
      return sessionDto(session);
    },

    async get(deviceId, id) {
      return sessionDto(await ownSession(deviceId, id));
    },

    /** status is optional: 'active' or 'ended'. */
    async list(deviceId, status) {
      return (await repos.sessions.listByDevice(deviceId, status)).map(sessionDto);
    },

    /** Adds time. If the time already ran out, the extra time counts from now. */
    async extend(deviceId, id, addMin) {
      const session = await ownSession(deviceId, id);
      assertActive(session);
      const slot = await repos.slots.findByCode(session.slotCode);

      const now = clock();
      const base = Math.max(session.endsAt.getTime(), now.getTime());
      const endsAt = new Date(base + addMin * MIN);
      const extraFee = calcFee(slot.pricePerHour, addMin);

      // on a lane shared with autos a stay cannot grow past the agreed limit, or into the stand's busy hours
      const stand = slot.vehicle === 'car' ? (await repos.stands.listByLanes([slot.laneId]))[0] : null;
      if (stand) {
        const total = Math.round((endsAt.getTime() - session.startedAt.getTime()) / MIN);
        if (total > stand.maxStayMin || (endsAt.getTime() - now.getTime()) / MIN > peakState(stand.peaks, now).minsToNext) {
          throw conflict('STAND_LIMIT', `This lane is shared with an auto stand, so the stay cannot be longer. The limit is ${stand.maxStayMin} minutes.`);
        }
      }

      const updated = await repos.sessions.update(id, {
        endsAt,
        durationMin: Math.round((endsAt.getTime() - session.startedAt.getTime()) / MIN),
        fee: session.fee + extraFee,
        paid: session.paid && extraFee === 0,
      });
      return sessionDto(updated);
    },

    /** "I've left": the slot is free again straight away. */
    async end(deviceId, id) {
      const session = await ownSession(deviceId, id);
      assertActive(session);
      return sessionDto(await repos.sessions.update(id, { status: 'ended', endedAt: clock() }));
    },

    /**
     * Marks the fee as paid. DEMO ONLY: it trusts the app. The first real version has the driver pay the host by UPI
     * and the HOST confirm (see host service), then a payment gateway later.
     */
    async markPaid(deviceId, id) {
      await ownSession(deviceId, id);
      return sessionDto(await repos.sessions.update(id, { paid: true }));
    },
  };
}
