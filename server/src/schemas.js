import { z } from 'zod';

// What the API accepts. If the frontend sends something else, it gets a clear 400 with the field name.

const vehicleType = z.enum(['car', 'bike']);
const areaId = z.string().min(1).max(40);
const slotCode = z.string().trim().toUpperCase().regex(/^GP-[A-Z]{3}-\d{3}$/, 'Slot codes look like GP-SIT-014');

export const slotCodeParam = z.object({ code: slotCode });
export const idParam = z.object({ id: z.string().min(1).max(64) });

export const slotsQuery = z.object({
  areaId: areaId.optional(),
  laneId: z.string().max(40).optional(),
  vehicle: vehicleType.optional(),
  kind: z.enum(['public', 'private']).optional(),
});

export const lanesQuery = z.object({ areaId: areaId.optional() });

export const reportBody = z.object({
  reason: z.enum(['occupied', 'free', 'blocked', 'sign', 'overstay', 'other']),
});

export const addVehicleBody = z.object({
  number: z.string().min(4).max(20),
  nickname: z.string().max(20).optional(),
  type: vehicleType,
});

export const sessionsQuery = z.object({ status: z.enum(['active', 'ended']).optional() });

export const startSessionBody = z.object({
  slotCode,
  vehicleId: z.string().min(1).max(64),
  durationMin: z.number().int(),
});

export const extendBody = z.object({ addMin: z.number().int().min(1).max(240) });

export const createHostSlotBody = z.object({
  areaId,
  hostName: z.string().trim().min(2).max(60),
  label: z.string().max(10).optional(),
  vehicle: vehicleType,
  pricePerHour: z.number().int().min(0).max(1000),
  hours: z.string().trim().min(3).max(40),
  upi: z.string().trim().regex(/^[\w.-]{2,}@[A-Za-z]{2,}$/, 'UPI id looks like name@bank'),
  lat: z.number().min(-90).max(90).optional(),
  lng: z.number().min(-180).max(180).optional(),
});

export const updateHostSlotBody = z.object({
  active: z.boolean().optional(),
  pricePerHour: z.number().int().min(0).max(1000).optional(),
  hours: z.string().trim().min(3).max(40).optional(),
  upi: createHostSlotBody.shape.upi.optional(),
});

// ---------- admin ----------

const lat = z.number().min(-90).max(90);
const lng = z.number().min(-180).max(180);

export const adminAreaBody = z.object({
  name: z.string().trim().min(2).max(40),
  landmark: z.string().trim().max(60).optional(),
  codePrefix: z.string().trim().length(3).optional(),
  lat,
  lng,
});

export const adminLaneBody = z.object({
  areaId,
  name: z.string().trim().max(30).optional(),
  hint: z.string().trim().max(80).optional(),
  kind: z.enum(['public', 'private']),
  hostName: z.string().trim().max(60).optional(),
  lat,
  lng,
});

export const adminSlotBody = z.object({
  laneId: z.string().min(1).max(40),
  label: z.string().trim().max(10).optional(),
  vehicle: vehicleType,
  pricePerHour: z.number().int().min(0).max(1000).default(0),
  walkMin: z.number().int().min(0).max(60).default(3),
  distanceM: z.number().int().min(0).max(5000).default(200),
  hours: z.string().trim().max(40).optional(),
  upi: createHostSlotBody.shape.upi.optional(),
  lat: lat.optional(),
  lng: lng.optional(),
});

export const adminSlotPatch = z.object({
  label: z.string().trim().min(1).max(10).optional(),
  active: z.boolean().optional(),
  verified: z.boolean().optional(),
  pricePerHour: z.number().int().min(0).max(1000).optional(),
  hours: z.string().trim().min(3).max(40).optional(),
  upi: createHostSlotBody.shape.upi.optional(),
});

export const skipTimeBody = z.object({ minutes: z.number().int().min(1).max(720) });

// ---------- field survey ----------

export const laneIdParam = z.object({ id: z.string().trim().regex(/^L-[A-Z0-9]+-[A-Z0-9]+$/i, 'Lane ids look like L-SIT-3') });

export const surveyBody = z.object({
  surveyor: z.string().trim().min(2).max(60),
  widthM: z.number().min(1).max(30).optional(),
  lit: z.enum(['yes', 'no', 'unsure']),
  noParkingSign: z.boolean(),
  fitsCar: z.boolean(),
  fitsBike: z.boolean(),
  entranceNote: z.string().trim().max(160).optional(),
  notes: z.string().trim().max(400).optional(),
  // where the surveyor stood at the lane entrance (fixes the map pin)
  lat: z.number().min(-90).max(90).optional(),
  lng: z.number().min(-180).max(180).optional(),
});

export const keeperBody = z.object({
  pin: z.string().regex(/^\d{6}$/, 'The PIN is 6 digits'),
  minutes: z.coerce.number().int().min(1).max(1440).default(60),
  keeper: z.string().trim().max(40).default(''),
});

// ---------- shared auto stand ----------

const pin = keeperBody.shape.pin;
const autoNo = z.number().int().min(1).max(40);

export const standBody = z.object({
  name: z.string().trim().min(2).max(60),
  autosTotal: z.number().int().min(1).max(40),
  autosPerBay: z.number().int().min(1).max(4),
  maxBays: z.number().int().min(1).max(40),
  reserve: z.number().int().min(0).max(10).default(1),
  peaks: z.string().trim().max(120).default(''),
  maxStayMin: z.number().int().min(15).max(240).default(60),
  agreedCount: z.number().int().min(0).max(40),
});
export const standAutoBody = z.object({ pin, autoNo, here: z.boolean() });
export const standTakeBody = z.object({ pin, autoNo });
export const rideTakeParam = z.object({ id: laneIdParam.shape.id, rideId: z.string().min(1).max(64) });
export const rideBody = z.object({ sessionId: z.string().min(1).max(64) });
export const rideQuery = rideBody;

export const photoBody = z.object({
  kind: z.enum(['entrance', 'side', 'night', 'sign', 'other']),
  dataUrl: z.string().max(700 * 1024),
});
