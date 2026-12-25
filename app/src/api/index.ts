import { DEMO_HOST_DEVICE, DEMO_HOST_NAME, request } from '@/api/client';
import type { Area, Lane, Session, Slot, VehicleType, Vehicle } from '@/types';

// One function per endpoint. The store and a few host screens call these; nothing else builds URLs.
// The server sends dates as ISO text and calls the slot id "code": the mappers below turn that into what the screens use.

const ms = (iso: string | null | undefined) => (iso ? Date.parse(iso) : undefined);

/** A slot as sent by the server, with its live status and (masked) parked vehicle. */
export interface ApiSlot extends Omit<Slot, 'id' | 'active' | 'updatedAt' | 'confirmedAt'> {
  code: string;
  status: 'free' | 'occupied' | 'soon' | 'over' | 'reported' | 'paused' | 'blocked' | 'full' | 'stand';
  fullBy?: string | null;
  until: string | null;
  updatedAt: string | null;
  confirmedAt: string | null;
  session: { plate: string; vehicleType: VehicleType; startedAt: string; endsAt: string } | null;
}

export interface SlotView {
  slot: Slot;
  blockedUntil?: number;
  /** a shopkeeper marked the whole lane full until then */
  full?: { until: number; by?: string };
  /** this bay is kept for the autos of a shared stand right now */
  held?: boolean;
  /** the other driver parked there (masked number), if any */
  other?: Session;
  reportedUntil?: number;
}

export function mapSlot(s: ApiSlot): SlotView {
  const { code, status, until, session, upi, updatedAt, confirmedAt, fullBy, ...rest } = s;
  const slot: Slot = { ...rest, id: code, upi: upi ?? undefined, active: status !== 'paused', updatedAt: ms(updatedAt), confirmedAt: ms(confirmedAt) };
  const other: Session | undefined = session
    ? {
        id: `o_${code}`,
        slotId: code,
        plate: session.plate,
        vehicleType: session.vehicleType,
        startedAt: ms(session.startedAt)!,
        endsAt: ms(session.endsAt)!,
        durationMin: Math.round((ms(session.endsAt)! - ms(session.startedAt)!) / 60000),
        fee: 0,
        paid: true,
        status: 'active',
        mine: false,
      }
    : undefined;
  return { slot, other, held: status === 'stand', reportedUntil: status === 'reported' && until ? ms(until) : undefined, blockedUntil: status === 'blocked' && until ? ms(until) : undefined, full: status === 'full' && until ? { until: ms(until)!, by: fullBy ?? undefined } : undefined };
}

export function mapSession(s: any): Session {
  return {
    id: s.id,
    slotId: s.slotCode,
    vehicleId: s.vehicleId ?? undefined,
    plate: s.plate,
    vehicleType: s.vehicleType,
    startedAt: ms(s.startedAt)!,
    endsAt: ms(s.endsAt)!,
    durationMin: s.durationMin,
    fee: s.fee,
    paid: s.paid,
    status: s.status,
    endedAt: ms(s.endedAt),
    mine: true,
  };
}

const HOST = { device: DEMO_HOST_DEVICE };

export interface HostBooking {
  plate: string;
  slotCode: string;
  bay?: string;
  startedAt: number;
  endsAt: number;
  fee: number;
  status: 'active' | 'ended';
}
export interface HostDashboard {
  earnings: { today: number; month: number; week: { date: string; amount: number }[] };
  spaces: number;
  bookings: HostBooking[];
}

export interface LaneSurvey {
  surveyed: boolean;
  survey: { surveyedAt: string; widthM: number | null; lit: 'yes' | 'no' | 'unsure'; fitsCar: boolean; fitsBike: boolean; noParkingSign: boolean; entranceNote: string } | null;
  photos: { id: string; kind: string }[];
}

export const api = {
  time: () => request<{ now: string; demoMode: boolean }>('/api/time'),
  areas: async (): Promise<Area[]> => (await request('/api/areas')).areas,
  lanes: async (): Promise<Lane[]> => (await request('/api/lanes')).lanes,
  slots: async (): Promise<SlotView[]> => (await request('/api/slots')).slots.map(mapSlot),
  report: (code: string, reason: string) => request(`/api/slots/${code}/reports`, { method: 'POST', body: { reason } }),

  laneSurvey: (laneId: string) => request<LaneSurvey>(`/api/lanes/${laneId}/survey`),

  vehicles: async (): Promise<Vehicle[]> => (await request('/api/vehicles')).vehicles,
  addVehicle: async (v: { number: string; nickname: string; type: VehicleType }): Promise<Vehicle> => (await request('/api/vehicles', { method: 'POST', body: v })).vehicle,
  removeVehicle: (id: string) => request(`/api/vehicles/${id}`, { method: 'DELETE' }),

  sessions: async (): Promise<Session[]> => (await request('/api/sessions')).sessions.map(mapSession),
  startSession: async (body: { slotCode: string; vehicleId: string; durationMin: number }) => mapSession((await request('/api/sessions', { method: 'POST', body })).session),
  extendSession: async (id: string, addMin: number) => mapSession((await request(`/api/sessions/${id}/extend`, { method: 'POST', body: { addMin } })).session),
  endSession: async (id: string) => mapSession((await request(`/api/sessions/${id}/end`, { method: 'POST' })).session),
  paySession: async (id: string) => mapSession((await request(`/api/sessions/${id}/pay`, { method: 'POST' })).session),

  // host (the demo acts as a seeded host)
  hostDashboard: async (): Promise<HostDashboard> => {
    const d = await request('/api/host/dashboard', HOST);
    return { ...d, bookings: d.bookings.map((b: any) => ({ ...b, startedAt: ms(b.startedAt), endsAt: ms(b.endsAt) })) };
  },
  hostSlots: async (): Promise<SlotView[]> => (await request('/api/host/slots', HOST)).slots.map(mapSlot),
  hostCreateSlot: async (body: { areaId: string; label?: string; vehicle: VehicleType; pricePerHour: number; hours: string; upi: string }): Promise<Slot> =>
    mapSlot((await request('/api/host/slots', { ...HOST, method: 'POST', body: { hostName: DEMO_HOST_NAME, ...body } })).slot).slot,
  hostUpdateSlot: (code: string, patch: { active?: boolean }) => request(`/api/host/slots/${code}`, { ...HOST, method: 'PATCH', body: patch }),

  // demo tools (the server runs them only when DEMO_MODE=true)
  demoOtherParks: () => request<{ slotCode: string | null }>('/api/demo/other-parks', { method: 'POST' }),
  demoOtherLeaves: () => request<{ slotCode: string | null }>('/api/demo/other-leaves', { method: 'POST' }),
  demoRushHour: () => request<{ filled: number }>('/api/demo/rush-hour', { method: 'POST' }),
  demoSkipTime: (minutes: number) => request('/api/demo/skip-time', { method: 'POST', body: { minutes } }),
  demoReset: () => request('/api/demo/reset', { method: 'POST' }),
};
