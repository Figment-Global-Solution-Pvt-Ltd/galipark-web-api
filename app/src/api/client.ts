import AsyncStorage from "@react-native-async-storage/async-storage";
import Constants from "expo-constants";

// The one place the app talks HTTP to the GaliPark server (Node + Postgres, see /server).

/**
 * Where the API lives.
 *  1. EXPO_PUBLIC_API_URL if set (.env file, or EAS build profile) - always used for hosted builds, e.g. https://api.galipark.in
 *  2. in development, the same computer that runs Metro, on port 4000 (so you never type your IP)
 *  3. otherwise (a release build) the hosted API below
 */
export const HOSTED_API = 'https://galipark-api.onrender.com';

export function apiBase(): string {
  const fromEnv = process.env.EXPO_PUBLIC_API_URL;
  if (fromEnv) return fromEnv.replace(/\/$/, "");
  if (__DEV__) {
    const host = Constants.expoConfig?.hostUri?.split(':')[0];
    return host ? `http://${host}:4000` : 'http://localhost:4000';
  }
  return HOSTED_API;
}

export class ApiError extends Error {
  status: number;
  code: string;
  constructor(status: number, code: string, message: string) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

// ---- who am I: no sign-in, the phone makes a random id once and keeps it ----
const DEVICE_KEY = "galipark.deviceId";
let deviceId: string | null = null;

export async function getDeviceId(): Promise<string> {
  if (deviceId) return deviceId;
  let id = await AsyncStorage.getItem(DEVICE_KEY);
  if (!id) {
    id = `m-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 12)}${Math.random().toString(36).slice(2, 10)}`;
    await AsyncStorage.setItem(DEVICE_KEY, id);
  }
  deviceId = id;
  return id;
}

/** The host screens of the demo act as this seeded host (see server/db/seed-data.js). */
export const DEMO_HOST_DEVICE = "demo-host-kulkarni";
export const DEMO_HOST_NAME = "Kulkarni Residence";

/** request('/api/slots') -> parsed JSON. Options: { method, body, device } */
export async function request<T = any>(
  path: string,
  opts: { method?: string; body?: unknown; device?: string } = {},
): Promise<T> {
  const headers: Record<string, string> = {
    "X-Device-Id": opts.device ?? (await getDeviceId()),
  };
  if (opts.body !== undefined) headers["Content-Type"] = "application/json";

  let res: Response;
  try {
    res = await fetch(`${apiBase()}${path}`, {
      method: opts.method ?? "GET",
      headers,
      body: opts.body === undefined ? undefined : JSON.stringify(opts.body),
    });
  } catch {
    throw new ApiError(
      0,
      "NETWORK",
      "Cannot reach the GaliPark server. Check your internet or Wi-Fi.",
    );
  }
  if (res.status === 204) return null as T;

  const data = await res.json().catch(() => null);
  if (!res.ok)
    throw new ApiError(
      res.status,
      data?.error?.code ?? "UNKNOWN",
      data?.error?.message ?? `Request failed (${res.status})`,
    );
  return data as T;
}
