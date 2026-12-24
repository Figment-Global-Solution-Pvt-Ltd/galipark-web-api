// The one place that talks HTTP to the Node server.

const BASE = import.meta.env.VITE_API_URL ?? ''; // '' = same address (the dev proxy or the hosting proxy forwards /api)

/** Anything the server said "no" to, or a network failure. `code` is stable (use it in logic), `message` is for people. */
export class ApiError extends Error {
  constructor(status, code, message, details) {
    super(message);
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

// ---- who am I: there is no sign-in, so the browser makes a random id once ----

export function getDeviceId() {
  let id = localStorage.getItem('galipark.deviceId');
  if (!id) {
    id = crypto.randomUUID();
    localStorage.setItem('galipark.deviceId', id);
  }
  return id;
}

/** The host screens of the demo act as this seeded host (see server/db/seed-data.js). */
export const DEMO_HOST_DEVICE = 'demo-host-kulkarni';
export const DEMO_HOST_NAME = 'Kulkarni Residence';

// ---- the admin key lives only for this browser tab ----
export const getAdminKey = () => sessionStorage.getItem('galipark.adminKey') ?? '';
export const setAdminKey = (key) => (key ? sessionStorage.setItem('galipark.adminKey', key) : sessionStorage.removeItem('galipark.adminKey'));

/** Where the live stream (Server-Sent Events) is. */
export const streamUrl = () => `${BASE}/api/stream`;

/** The address of a lane photo (the API serves the picture itself). */
export const photoUrl = (id) => `${BASE}/api/photos/${id}`;

/** A photo that is still waiting for review: only the admin may see it, so it is fetched with the key and shown from memory. */
export async function adminPhotoBlobUrl(id) {
  const res = await fetch(`${BASE}/api/admin/photos/${id}/raw`, { headers: { 'X-Admin-Key': getAdminKey() } });
  if (!res.ok) throw new ApiError(res.status, 'UNKNOWN', 'Could not load the photo');
  return URL.createObjectURL(await res.blob());
}

/** request('/api/slots') -> parsed JSON. Options: { method, body, device } */
export async function request(path, { method = 'GET', body, device } = {}) {
  const headers = { 'X-Device-Id': device ?? getDeviceId() };
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  if (getAdminKey()) headers['X-Admin-Key'] = getAdminKey();

  let res;
  try {
    res = await fetch(`${BASE}${path}`, { method, headers, body: body === undefined ? undefined : JSON.stringify(body) });
  } catch {
    throw new ApiError(0, 'NETWORK', 'Cannot reach the GaliPark server. Is it running?');
  }
  if (res.status === 204) return null;

  const data = await res.json().catch(() => null);
  if (!res.ok) {
    const e = data?.error;
    throw new ApiError(res.status, e?.code ?? 'UNKNOWN', e?.message ?? `Request failed (${res.status})`, e?.details);
  }
  return data;
}
