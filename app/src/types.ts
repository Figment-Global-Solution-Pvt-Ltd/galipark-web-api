export type Lang = 'en' | 'hi' | 'mr';
export type VehicleType = 'car' | 'bike';
export type SlotKind = 'public' | 'private';
export type AreaId = string; // areas come from the server
export type Status = 'free' | 'occupied' | 'soon' | 'over' | 'reported' | 'paused' | 'blocked' | 'full' | 'stand';

export interface Area {
  id: AreaId;
  name: string;
  landmark: string;
  lat: number;
  lng: number;
}

export interface Lane {
  id: string;
  areaId: AreaId;
  name: string;
  hint: string;
  kind: SlotKind;
  host?: string;
  lat: number;
  lng: number;
  /** walked and photographed by the team */
  surveyed?: boolean;
  photoCount?: number;
}

export interface Slot {
  id: string; // the code printed in the QR, e.g. GP-SIT-014
  laneId: string;
  areaId: AreaId;
  label: string; // bay number
  vehicle: VehicleType;
  kind: SlotKind;
  pricePerHour: number;
  walkMin: number;
  distanceM: number;
  lat: number;
  lng: number;
  hours: string;
  rules: string[];
  ownerId?: string;
  upi?: string;
  verified: boolean;
  active: boolean;
  /** last time anyone parked, left or reported here (ms), if ever */
  updatedAt?: number;
  /** when we last KNEW it was free (someone left or tapped "still free"); free slots older than 45 min are only "probably free" */
  confirmedAt?: number;
  /** set on lanes with a shared auto stand: autos there now, and the longest stay allowed on this bay */
  stand?: { name: string; autosHere: number; autosTotal: number; maxStayMin: number } | null;
}

export interface Vehicle {
  id: string;
  number: string; // normalised, e.g. MH31AB1234
  nickname: string;
  type: VehicleType;
}

export interface Session {
  id: string;
  slotId: string;
  vehicleId?: string;
  plate: string;
  vehicleType: VehicleType;
  startedAt: number;
  endsAt: number;
  durationMin: number;
  fee: number;
  paid: boolean;
  status: 'active' | 'ended';
  endedAt?: number;
  mine: boolean;
  warned?: boolean;
  expired?: boolean;
  notifIds?: string[];
}

export interface Report {
  id: string;
  slotId: string;
  reason: string;
  at: number;
}

export interface SlotState {
  status: Status;
  session?: Session;
  until?: number;
}
