import { DEMO_HOST_DEVICE, DEMO_HOST_NAME, request } from '@/api/client';
import { mapBooking, mapSession, mapSlot } from '@/api/mappers';

// One function per endpoint. Pages and the store call these; nothing else builds URLs.

const qs = (params) => {
  const text = new URLSearchParams(Object.entries(params).filter(([, v]) => v !== undefined && v !== null)).toString();
  return text ? `?${text}` : '';
};
const HOST = { device: DEMO_HOST_DEVICE };

export const api = {
  // ---- catalog (anyone) ----
  time: async () => request('/api/time'),
  areas: async () => (await request('/api/areas')).areas,
  lanes: async () => (await request('/api/lanes')).lanes,
  live: () => request('/api/live'),
  slots: async (filter = {}) => (await request(`/api/slots${qs(filter)}`)).slots.map(mapSlot),
  slot: async (code) => mapSlot((await request(`/api/slots/${code}`)).slot),
  report: (code, reason) => request(`/api/slots/${code}/reports`, { method: 'POST', body: { reason } }),

  // ---- shared auto stand ----
  stands: async () => (await request('/api/stands')).stands,
  stand: (laneId) => request(`/api/stands/${laneId}`),
  standAuto: (laneId, body) => request(`/api/stands/${laneId}/autos`, { method: 'POST', body }),
  takeRide: (laneId, rideId, body) => request(`/api/stands/${laneId}/rides/${rideId}/take`, { method: 'POST', body }),
  rideFor: (sessionId) => request(`/api/rides${qs({ sessionId })}`),
  askRide: (sessionId) => request('/api/rides', { method: 'POST', body: { sessionId } }),
  saveStand: (laneId, body) => request(`/api/admin/lanes/${laneId}/stand`, { method: 'PUT', body }),
  removeStand: (laneId) => request(`/api/admin/lanes/${laneId}/stand`, { method: 'DELETE' }),

  // ---- driver ----
  vehicles: async () => (await request('/api/vehicles')).vehicles,
  addVehicle: async (v) => (await request('/api/vehicles', { method: 'POST', body: v })).vehicle,
  removeVehicle: (id) => request(`/api/vehicles/${id}`, { method: 'DELETE' }),
  sessions: async (status) => (await request(`/api/sessions${qs({ status })}`)).sessions.map(mapSession),
  startSession: async (body) => mapSession((await request('/api/sessions', { method: 'POST', body })).session),
  extendSession: async (id, addMin) => mapSession((await request(`/api/sessions/${id}/extend`, { method: 'POST', body: { addMin } })).session),
  endSession: async (id) => mapSession((await request(`/api/sessions/${id}/end`, { method: 'POST' })).session),
  paySession: async (id) => mapSession((await request(`/api/sessions/${id}/pay`, { method: 'POST' })).session),

  // ---- host (the demo acts as a seeded host) ----
  hostDashboard: async () => {
    const d = await request('/api/host/dashboard', HOST);
    return { ...d, bookings: d.bookings.map(mapBooking) };
  },
  hostSlots: async () => (await request('/api/host/slots', HOST)).slots.map(mapSlot),
  hostCreateSlot: async (body) =>
    mapSlot((await request('/api/host/slots', { ...HOST, method: 'POST', body: { hostName: DEMO_HOST_NAME, ...body } })).slot),
  hostUpdateSlot: async (code, patch) => mapSlot((await request(`/api/host/slots/${code}`, { ...HOST, method: 'PATCH', body: patch })).slot),

  // ---- admin and city (need the admin key) ----
  adminCheck: () => request('/api/admin/check'),
  cityImpact: () => request('/api/city/impact'),
  cityOverview: async () => {
    const d = await request('/api/admin/overview');
    return { ...d, overstays: d.overstays.map(mapBooking) };
  },
  // ---- field survey ----
  laneSurvey: (laneId) => request(`/api/lanes/${laneId}/survey`),
  saveSurvey: (laneId, body) => request(`/api/admin/lanes/${laneId}/survey`, { method: 'PUT', body }),
  addLanePhoto: async (laneId, kind, dataUrl) => (await request(`/api/admin/lanes/${laneId}/photos`, { method: 'POST', body: { kind, dataUrl } })).photo,
  suggestPhoto: (laneId, dataUrl) => request(`/api/lanes/${laneId}/photos/suggest`, { method: 'POST', body: { kind: 'other', dataUrl } }),
  pendingPhotos: async () => (await request('/api/admin/photos/pending')).photos,
  approvePhoto: (id) => request(`/api/admin/photos/${id}/approve`, { method: 'POST' }),
  keeperFull: (laneId, body) => request(`/api/keeper/lanes/${laneId}/full`, { method: 'POST', body }),
  keeperOpen: (laneId, pin) => request(`/api/keeper/lanes/${laneId}/open`, { method: 'POST', body: { pin } }),
  keeperLanes: async () => (await request('/api/admin/keepers')).lanesWithPin,
  issueKeeperPin: (laneId) => request(`/api/admin/lanes/${laneId}/keeper-pin`, { method: 'POST' }),
  deleteLanePhoto: (id) => request(`/api/admin/photos/${id}`, { method: 'DELETE' }),

  adminSlots: async () => (await request('/api/admin/slots')).slots.map(mapSlot),
  adminCreateArea: async (body) => (await request('/api/admin/areas', { method: 'POST', body })).area,
  adminCreateLane: async (body) => (await request('/api/admin/lanes', { method: 'POST', body })).lane,
  adminCreateSlot: async (body) => mapSlot((await request('/api/admin/slots', { method: 'POST', body })).slot),
  adminUpdateSlot: async (code, patch) => mapSlot((await request(`/api/admin/slots/${code}`, { method: 'PATCH', body: patch })).slot),
  adminDeleteSlot: (code) => request(`/api/admin/slots/${code}`, { method: 'DELETE' }),

  // ---- demo tools (server runs them only in DEMO_MODE) ----
  demoOtherParks: () => request('/api/demo/other-parks', { method: 'POST' }),
  demoOtherLeaves: () => request('/api/demo/other-leaves', { method: 'POST' }),
  demoRushHour: () => request('/api/demo/rush-hour', { method: 'POST' }),
  demoSkipTime: (minutes) => request('/api/demo/skip-time', { method: 'POST', body: { minutes } }),
  demoReset: () => request('/api/demo/reset', { method: 'POST' }),
};
