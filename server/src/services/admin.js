import { badRequest, conflict, notFound } from '../errors.js';
import { PRIVATE_RULES, PUBLIC_RULES } from '../lib/rules.js';
import { areaDto, laneDto, slotDto } from './dto.js';

const slug = (text) => text.toLowerCase().replace(/[^a-z0-9]+/g, '').slice(0, 30);

/**
 * The admin portal (NMC / GaliPark team): add areas, lanes and slots, verify, pause or delete them.
 * A public lane slot is only shown to drivers once it is verified, so this is where the "checked with NMC" step lives.
 */
export function createAdminService({ repos, slotsService }) {
  return {
    /** Every slot, verified or not, with live status. */
    async listSlots() {
      const slots = await repos.slots.list({});
      return (await slotsService.withState(slots)).map(({ slot, state }) => ({ ...slotDto(slot, state), active: slot.active }));
    },

    async createArea({ name, landmark, lat, lng, codePrefix }) {
      const prefix = (codePrefix || name.replace(/[^A-Za-z]/g, '').slice(0, 3)).toUpperCase();
      if (!/^[A-Z]{3}$/.test(prefix)) throw badRequest('VALIDATION_FAILED', 'The area code must be exactly 3 letters, for example SIT');
      const id = slug(name);
      if (!id) throw badRequest('VALIDATION_FAILED', 'Give the area a name');
      return areaDto(await repos.catalog.createArea({ id, codePrefix: prefix, name: name.trim(), landmark: landmark?.trim() || name.trim(), lat, lng }));
    },

    async createLane(input) {
      const lane = await repos.catalog.createLane({
        areaId: input.areaId, name: input.name?.trim(), hint: input.hint?.trim(), kind: input.kind,
        hostName: input.kind === 'private' ? input.hostName?.trim() : null, lat: input.lat, lng: input.lng,
      });
      if (!lane) throw notFound('AREA_NOT_FOUND', 'No such area');
      if (lane.kind === 'private' && !lane.host) throw badRequest('VALIDATION_FAILED', 'A private lane needs the host name');
      return laneDto(lane);
    },

    /** Adds a bay to a lane. The code (GP-SIT-301 ...) is made automatically. Public lanes are always free. */
    async createSlot(input) {
      const lane = await repos.catalog.findLane(input.laneId);
      if (!lane) throw notFound('LANE_NOT_FOUND', 'No such lane');
      const code = await repos.slots.nextCode(lane.areaId);
      const isPrivate = lane.kind === 'private';
      const slot = await repos.slots.create({
        code, laneId: lane.id, areaId: lane.areaId, label: input.label?.trim() || code.slice(-3), vehicle: input.vehicle, kind: lane.kind,
        pricePerHour: isPrivate ? input.pricePerHour : 0, walkMin: input.walkMin, distanceM: input.distanceM,
        lat: input.lat ?? lane.lat, lng: input.lng ?? lane.lng,
        hours: input.hours?.trim() || (isPrivate ? '8 AM to 9 PM' : '6 AM to 11 PM'), rules: isPrivate ? PRIVATE_RULES : PUBLIC_RULES,
        ownerDeviceId: lane.ownerDeviceId ?? null, upi: isPrivate ? input.upi ?? null : null, verified: true, active: true,
      });
      const [{ state }] = await slotsService.withState([slot]);
      return { ...slotDto(slot, state), active: slot.active };
    },

    /** Verify, pause, rename, change price or hours. */
    async updateSlot(code, patch) {
      if (!(await repos.slots.findByCode(code))) throw notFound('SLOT_NOT_FOUND', `No slot with code ${code}`);
      const slot = await repos.slots.update(code, patch);
      const [{ state }] = await slotsService.withState([slot]);
      return { ...slotDto(slot, state), active: slot.active };
    },

    async deleteSlot(code) {
      if (!(await repos.slots.remove(code))) throw notFound('SLOT_NOT_FOUND', `No slot with code ${code}`);
    },
  };
}
