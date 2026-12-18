import { config } from '../config.js';
import { badRequest, notFound } from '../errors.js';
import { PRIVATE_RULES } from '../lib/rules.js';
import { publicSessionDto, slotDto } from './dto.js';

const DAY = 24 * 60 * 60 * 1000;

/** House owners and shopkeepers: list space inside their own property, pause it, see bookings and earnings. */
export function createHostService({ repos, slotsService, clock }) {
  async function ownSlot(deviceId, code) {
    const slot = await repos.slots.findByCode(code);
    if (!slot || slot.ownerDeviceId !== deviceId) throw notFound('SLOT_NOT_FOUND', 'Slot not found');
    return slot;
  }

  return {
    /** My slots, with live status. Hosts see their own slots even before they are verified. */
    async listSlots(deviceId) {
      const slots = await repos.slots.listByOwner(deviceId);
      return (await slotsService.withState(slots)).map(({ slot, state }) => ({ ...slotDto(slot, state), active: slot.active }));
    },

    /** List a new space. The public lane in front of a house can never be listed, only space inside your own property. */
    async createSlot(deviceId, input) {
      const code = await repos.slots.nextCode(input.areaId);
      if (!code) throw notFound('AREA_NOT_FOUND', `No area called ${input.areaId}`);
      const lane = await repos.catalog.findOrCreateHostLane({ deviceId, areaId: input.areaId, hostName: input.hostName });
      const slot = await repos.slots.create({
        code,
        laneId: lane.id,
        areaId: input.areaId,
        label: input.label?.trim() || code.slice(-3),
        vehicle: input.vehicle,
        kind: 'private',
        pricePerHour: input.pricePerHour,
        walkMin: input.walkMin ?? 4,
        distanceM: input.distanceM ?? 300,
        lat: input.lat ?? lane.lat,
        lng: input.lng ?? lane.lng,
        hours: input.hours,
        rules: PRIVATE_RULES,
        ownerDeviceId: deviceId,
        upi: input.upi,
        verified: config.autoVerifyHostSlots,
        active: true,
      });
      const [{ state }] = await slotsService.withState([slot]);
      return slotDto(slot, state);
    },

    /** Pause / resume, change price, hours or UPI. */
    async updateSlot(deviceId, code, patch) {
      await ownSlot(deviceId, code);
      if (Object.keys(patch).length === 0) throw badRequest('NOTHING_TO_UPDATE', 'Send at least one field to change');
      const slot = await repos.slots.update(code, patch);
      const [{ state }] = await slotsService.withState([slot]);
      return { ...slotDto(slot, state), active: slot.active };
    },

    /** Earnings and recent bookings. Only masked vehicle numbers. All numbers are worked out from real bookings. */
    async dashboard(deviceId) {
      const slots = await repos.slots.listByOwner(deviceId);
      const now = clock();
      const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate());
      const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);
      const since = new Date(Math.min(startOfMonth.getTime(), startOfToday.getTime() - 6 * DAY));

      const sessions = slots.length ? await repos.sessions.listBySlotsSince(slots.map((s) => s.code), since) : [];
      const sumFrom = (from) => sessions.filter((s) => s.startedAt >= from).reduce((n, s) => n + s.fee, 0);

      // last 7 days, oldest first, today last
      const week = Array.from({ length: 7 }, (_, i) => {
        const from = new Date(startOfToday.getTime() - (6 - i) * DAY);
        const to = new Date(from.getTime() + DAY);
        const amount = sessions.filter((s) => s.startedAt >= from && s.startedAt < to).reduce((n, s) => n + s.fee, 0);
        return { date: from.toISOString().slice(0, 10), amount };
      });

      const slotOf = new Map(slots.map((s) => [s.code, s]));
      const bookings = [...sessions]
        .sort((a, b) => b.startedAt - a.startedAt)
        .slice(0, 20)
        .map((s) => ({ ...publicSessionDto(s), slotCode: s.slotCode, bay: slotOf.get(s.slotCode)?.label, fee: s.fee, status: s.status }));

      return {
        earnings: { today: sumFrom(startOfToday), month: sumFrom(startOfMonth), week },
        spaces: slots.length,
        bookings,
      };
    },
  };
}
