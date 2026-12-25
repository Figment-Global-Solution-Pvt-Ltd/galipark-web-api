import { maskPlate } from '../lib/plate.js';

// What leaves the server. Keeping this in one file means a change to a JSON shape
// (for example the frontend wants one more field) is made here and nowhere else.
// Dates go out as ISO strings, e.g. "2026-12-19T09:30:00.000Z".

const iso = (date) => (date ? date.toISOString() : null);

/** A session as its OWNER sees it: full vehicle number. */
export const sessionDto = (s) => ({
  id: s.id,
  slotCode: s.slotCode,
  vehicleId: s.vehicleId,
  plate: s.plate,
  vehicleType: s.vehicleType,
  startedAt: iso(s.startedAt),
  endsAt: iso(s.endsAt),
  durationMin: s.durationMin,
  fee: s.fee,
  paid: s.paid,
  status: s.status,
  endedAt: iso(s.endedAt),
});

/** A session as EVERYONE ELSE sees it: masked number only, no ids. */
export const publicSessionDto = (s) => ({
  plate: maskPlate(s.plate),
  vehicleType: s.vehicleType,
  startedAt: iso(s.startedAt),
  endsAt: iso(s.endsAt),
});

/** A slot with its live status. Owner id and payment details stay private (UPI id only for paid slots). */
export const slotDto = (slot, state) => ({
  code: slot.code,
  laneId: slot.laneId,
  areaId: slot.areaId,
  label: slot.label,
  vehicle: slot.vehicle,
  kind: slot.kind,
  pricePerHour: slot.pricePerHour,
  walkMin: slot.walkMin,
  distanceM: slot.distanceM,
  lat: slot.lat,
  lng: slot.lng,
  hours: slot.hours,
  rules: slot.rules,
  verified: slot.verified,
  upi: slot.kind === 'private' ? slot.upi : null,
  status: state.status,
  until: iso(state.until),
  fullBy: state.status === 'full' ? state.keeper || null : null, // who said the lane is full (a shopkeeper's own words)
  confirmedAt: iso(state.confirmedAt), // when we last KNEW it was free (someone left, or tapped "still free")
  confidence: state.confidence ?? null, // free slots only: 'confirmed' (recent) or 'unconfirmed' (shown as "Probably free")
  updatedAt: iso(state.lastActivityAt), // last time anyone parked, left or reported here (null = nothing yet)
  stand: state.stand ?? null, // lanes with a shared auto stand only: autos there now, and the longest stay on this bay
  session: state.session ? publicSessionDto(state.session) : null,
});

export const vehicleDto = (v) => ({ id: v.id, number: v.number, nickname: v.nickname, type: v.type });

export const areaDto = (a) => ({ id: a.id, name: a.name, landmark: a.landmark, lat: a.lat, lng: a.lng });

export const laneDto = (l) => ({
  id: l.id,
  areaId: l.areaId,
  name: l.name,
  hint: l.hint,
  kind: l.kind,
  host: l.host ?? null,
  lat: l.lat,
  lng: l.lng,
  surveyed: l.surveyed ?? false, // walked and photographed by the team
  photoCount: l.photoCount ?? 0,
});
