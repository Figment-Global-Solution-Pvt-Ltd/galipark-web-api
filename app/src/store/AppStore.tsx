import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { AppState } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { api, type SlotView } from '@/api';
import { ApiError } from '@/api/client';
import { SAMPLE_VEHICLES } from '@/data/seed';
import { translate, type Key } from '@/i18n';
import { cancelAll, cancelIds, scheduleForSession } from '@/lib/notifications';
import { slotState } from '@/lib/status';
import type { Area, Lane, Lang, Session, Slot, SlotState, Vehicle, VehicleType } from '@/types';

// App state. The data (areas, lanes, slots, vehicles, parking) now lives on the server (Node + Postgres, see /server).
// This file loads it, keeps it fresh, and wraps every server call in an action. Screens call actions and read state,
// and never talk HTTP themselves. Only small personal things stay on the phone (language, onboarding, reminders).

export const MAX_VEHICLES = 4;
const KEY = 'galipark.v2';
const REFRESH_MS = 8000;

interface Persisted {
  onboarded: boolean;
  lang: Lang;
  /** which reminders already popped up, per session and end time (so extending allows a new reminder) */
  flags: Record<string, { warned?: boolean; expired?: boolean }>;
  /** ids of the local notifications scheduled for a session */
  notifIds: Record<string, string[]>;
}

const DEFAULTS: Persisted = { onboarded: false, lang: 'en', flags: {}, notifIds: {} };

export type AlertState = { sessionId: string; kind: 'warn' | 'expired' } | null;
type AddVehicleResult = { ok: true; id: string } | { ok: false; error: 'max' | 'dup' | 'other' };

export interface Actions {
  setLang(l: Lang): void;
  finishOnboarding(): void;
  refresh(): Promise<void>;
  addVehicle(v: { number: string; nickname: string; type: VehicleType }): Promise<AddVehicleResult>;
  removeVehicle(id: string): Promise<boolean>;
  /** returns the new session, or null if the server said no (an error message is shown) */
  startSession(i: { slot: Slot; vehicle: Vehicle; durationMin: number }): Promise<Session | null>;
  extendSession(id: string, addMin: number): Promise<void>;
  endSession(id: string): Promise<boolean>;
  markPaid(id: string): Promise<void>;
  flag(id: string, kind: 'warn' | 'expired'): void;
  dismissAlert(): void;
  reportSlot(slotId: string, reason: string): Promise<boolean>;
  setErrorHandler(fn: ((message: string) => void) | null): void;
  // demo tools (run by the server)
  simulateOther(): Promise<string | null>;
  freeOne(): Promise<string | null>;
  rushHour(): Promise<number>;
  skipTime(min: number): Promise<void>;
  loadSamples(): Promise<void>;
  resetDemo(): Promise<void>;
}

interface StoreValue extends Persisted {
  hydrated: boolean;
  /** 'ok' once the server answered, 'offline' when it cannot be reached */
  connection: 'loading' | 'ok' | 'offline';
  areas: Area[];
  lanes: Lane[];
  slots: Slot[];
  vehicles: Vehicle[];
  mine: Session[];
  /** other drivers, worked out from the slots (masked numbers) */
  others: Session[];
  reportedUntil: Record<string, number>;
  blockedUntil: Record<string, number>;
  fullInfo: Record<string, { until: number; by?: string }>;
  /** bays kept for the autos of a shared stand */
  held: Record<string, boolean>;
  /** server time minus phone time, in ms (the demo "skip ahead" moves the server clock) */
  offset: number;
  alert: AlertState;
  actions: Actions;
}

const StoreCtx = createContext<StoreValue | null>(null);
const ClockCtx = createContext<number>(Date.now());

export function StoreProvider({ children }: { children: React.ReactNode }) {
  const [p, setP] = useState<Persisted>(DEFAULTS);
  const [hydrated, setHydrated] = useState(false);
  const [connection, setConnection] = useState<StoreValue['connection']>('loading');
  const [areas, setAreas] = useState<Area[]>([]);
  const [lanes, setLanes] = useState<Lane[]>([]);
  const [views, setViews] = useState<SlotView[]>([]);
  const [vehicles, setVehicles] = useState<Vehicle[]>([]);
  const [sessions, setSessions] = useState<Session[]>([]);
  const [offset, setOffset] = useState(0);
  const [alert, setAlert] = useState<AlertState>(null);

  // refs let the (stable) actions read the latest state without being re-created
  const pRef = useRef(p);
  const sessionsRef = useRef(sessions);
  const viewsRef = useRef(views);
  const offsetRef = useRef(offset);
  useEffect(() => {
    pRef.current = p;
    sessionsRef.current = sessions;
    viewsRef.current = views;
    offsetRef.current = offset;
  });
  const errorHandler = useRef<((m: string) => void) | null>(null);

  // ---- load and save the small personal state ----
  useEffect(() => {
    (async () => {
      try {
        const raw = await AsyncStorage.getItem(KEY);
        if (raw) setP({ ...DEFAULTS, ...JSON.parse(raw) });
      } catch {
        // use defaults
      }
      setHydrated(true);
    })();
  }, []);
  useEffect(() => {
    if (hydrated) AsyncStorage.setItem(KEY, JSON.stringify(p)).catch(() => {});
  }, [p, hydrated]);

  // ---- load server data ----
  const refresh = useCallback(async () => {
    try {
      const [time, nextViews, nextSessions, nextVehicles] = await Promise.all([api.time(), api.slots(), api.sessions(), api.vehicles()]);
      setOffset(Date.parse(time.now) - Date.now());
      setViews(nextViews);
      setSessions(nextSessions);
      setVehicles(nextVehicles);
      setConnection('ok');
    } catch {
      setConnection((c) => (c === 'ok' ? 'ok' : 'offline'));
    }
  }, []);

  const loadCatalog = useCallback(async () => {
    try {
      const [a, l] = await Promise.all([api.areas(), api.lanes()]);
      setAreas(a);
      setLanes(l);
    } catch {
      // try again on the next refresh
    }
  }, []);

  useEffect(() => {
    const first = setTimeout(() => loadCatalog().then(refresh), 0);
    const id = setInterval(() => AppState.currentState === 'active' && refresh(), REFRESH_MS);
    const sub = AppState.addEventListener('change', (s) => s === 'active' && refresh());
    return () => {
      clearTimeout(first);
      clearInterval(id);
      sub.remove();
    };
  }, [refresh, loadCatalog]);

  // areas and lanes come once; if the first try failed, load them when the server answers
  useEffect(() => {
    if (connection !== 'ok' || areas.length > 0) return;
    const retry = setTimeout(loadCatalog, 0);
    return () => clearTimeout(retry);
  }, [connection, areas.length, loadCatalog]);

  // ---- derived state the screens already know ----
  const slots = useMemo(() => views.map((v) => v.slot), [views]);
  const reportedUntil = useMemo(() => {
    const out: Record<string, number> = {};
    for (const v of views) if (v.reportedUntil) out[v.slot.id] = v.reportedUntil;
    return out;
  }, [views]);

  const fullInfo = useMemo(() => {
    const out: Record<string, { until: number; by?: string }> = {};
    for (const v of views) if (v.full) out[v.slot.id] = v.full;
    return out;
  }, [views]);
  const held = useMemo(() => {
    const out: Record<string, boolean> = {};
    for (const v of views) if (v.held) out[v.slot.id] = true;
    return out;
  }, [views]);
  const blockedUntil = useMemo(() => {
    const out: Record<string, number> = {};
    for (const v of views) if (v.blockedUntil) out[v.slot.id] = v.blockedUntil;
    return out;
  }, [views]);

  const mine = useMemo(
    () =>
      sessions.map((s) => ({
        ...s,
        warned: p.flags[`${s.id}:${s.endsAt}`]?.warned,
        expired: p.flags[`${s.id}:${s.endsAt}`]?.expired,
        notifIds: p.notifIds[s.id],
      })),
    [sessions, p.flags, p.notifIds],
  );
  const others = useMemo(() => {
    const myActive = new Set(sessions.filter((s) => s.status === 'active').map((s) => s.slotId));
    return views.filter((v) => v.other && !myActive.has(v.slot.id)).map((v) => v.other!);
  }, [views, sessions]);

  const actions = useMemo<Actions>(() => {
    const t = (key: Key, vars?: Record<string, string | number>) => translate(pRef.current.lang, key, vars);
    const tell = (err: unknown) => {
      const e = err as ApiError;
      const known: Record<string, Key> = { SLOT_NOT_FREE: 'justTaken', PLATE_INVALID: 'plateInvalid', PLATE_DUPLICATE: 'plateDuplicate', VEHICLE_PARKED: 'cantRemoveParked', STAND_HELD: 'standHeldNote' };
      const message = e.code === 'MAX_VEHICLES' ? t('maxVehicles', { n: MAX_VEHICLES }) : known[e.code] ? t(known[e.code]) : e.message ?? 'Something went wrong';
      errorHandler.current?.(message);
    };
    /** runs a server call; on failure shows the message and returns undefined */
    const soft = async <T,>(call: () => Promise<T>): Promise<T | undefined> => {
      try {
        const out = await call();
        await refresh();
        return out;
      } catch (err) {
        tell(err);
        refresh();
        return undefined;
      }
    };
    const bayOf = (slotId: string) => viewsRef.current.find((v) => v.slot.id === slotId)?.slot.label ?? '';
    const setNotif = (id: string, ids: string[]) => setP((prev) => ({ ...prev, notifIds: { ...prev.notifIds, [id]: ids } }));
    const schedule = (s: Session) =>
      scheduleForSession(s, offsetRef.current, pRef.current.lang, bayOf(s.slotId)).then((ids) => setNotif(s.id, ids));

    return {
      setLang: (lang) => setP((prev) => ({ ...prev, lang })),
      finishOnboarding: () => setP((prev) => ({ ...prev, onboarded: true })),
      refresh,

      addVehicle: async (v) => {
        try {
          const created = await api.addVehicle(v);
          await refresh();
          return { ok: true, id: created.id };
        } catch (err) {
          const code = (err as ApiError).code;
          if (code === 'MAX_VEHICLES') return { ok: false, error: 'max' };
          if (code === 'PLATE_DUPLICATE') return { ok: false, error: 'dup' };
          tell(err);
          return { ok: false, error: 'other' };
        }
      },
      removeVehicle: async (id) => (await soft(() => api.removeVehicle(id))) !== undefined,

      startSession: async ({ slot, vehicle, durationMin }) => {
        const s = await soft(() => api.startSession({ slotCode: slot.id, vehicleId: vehicle.id, durationMin }));
        if (s) schedule(s);
        return s ?? null;
      },

      extendSession: async (id, addMin) => {
        cancelIds(pRef.current.notifIds[id]);
        const s = await soft(() => api.extendSession(id, addMin));
        setAlert((a) => (a && a.sessionId === id ? null : a));
        if (s) schedule(s);
      },

      endSession: async (id) => {
        cancelIds(pRef.current.notifIds[id]);
        const s = await soft(() => api.endSession(id));
        setAlert((a) => (a && a.sessionId === id ? null : a));
        return !!s;
      },

      markPaid: async (id) => {
        await soft(() => api.paySession(id));
      },

      flag: (id, kind) => {
        const s = sessionsRef.current.find((x) => x.id === id);
        if (!s) return;
        const key = `${id}:${s.endsAt}`;
        setP((prev) => {
          const cur = prev.flags[key] ?? {};
          const flags = { ...prev.flags, [key]: { warned: true, expired: kind === 'expired' ? true : cur.expired } };
          const keys = Object.keys(flags);
          if (keys.length > 60) delete flags[keys[0]]; // keep the file small
          return { ...prev, flags };
        });
        setAlert({ sessionId: id, kind });
      },
      dismissAlert: () => setAlert(null),

      reportSlot: async (slotId, reason) => (await soft(() => api.report(slotId, reason))) !== undefined,
      setErrorHandler: (fn) => {
        errorHandler.current = fn;
      },

      // ---- demo tools ----
      simulateOther: async () => (await soft(() => api.demoOtherParks()))?.slotCode ?? null,
      freeOne: async () => (await soft(() => api.demoOtherLeaves()))?.slotCode ?? null,
      rushHour: async () => (await soft(() => api.demoRushHour()))?.filled ?? 0,
      skipTime: async (min) => {
        await soft(() => api.demoSkipTime(min));
        // reminders must line up with the moved server clock
        for (const s of sessionsRef.current.filter((x) => x.status === 'active')) {
          cancelIds(pRef.current.notifIds[s.id]);
          schedule(s);
        }
      },
      loadSamples: async () => {
        for (const v of SAMPLE_VEHICLES) await api.addVehicle(v).catch(() => {}); // already saved or limit reached: fine
        await refresh();
      },
      resetDemo: async () => {
        cancelAll();
        await soft(() => api.demoReset());
        setP((prev) => ({ ...DEFAULTS, onboarded: true, lang: prev.lang }));
        setAlert(null);
      },
    };
  }, [refresh]);

  const value = useMemo<StoreValue>(
    () => ({ ...p, hydrated, connection, areas, lanes, slots, vehicles, mine, others, reportedUntil, blockedUntil, fullInfo, held, offset, alert, actions }),
    [p, hydrated, connection, areas, lanes, slots, vehicles, mine, others, reportedUntil, blockedUntil, fullInfo, held, offset, alert, actions],
  );

  return (
    <StoreCtx.Provider value={value}>
      <ClockProvider offset={offset}>{children}</ClockProvider>
    </StoreCtx.Provider>
  );
}

function ClockProvider({ offset, children }: { offset: number; children: React.ReactNode }) {
  const [now, setNow] = useState(() => Date.now() + offset);
  useEffect(() => {
    const tick = () => setNow(Date.now() + offset);
    tick();
    const id = setInterval(tick, 1000);
    return () => clearInterval(id);
  }, [offset]);
  return <ClockCtx.Provider value={now}>{children}</ClockCtx.Provider>;
}

export function useStore(): StoreValue {
  const v = useContext(StoreCtx);
  if (!v) throw new Error('StoreProvider missing');
  return v;
}

/** The app clock in ms (the server's time). Re-renders every second. */
export function useNow(): number {
  return useContext(ClockCtx);
}

export function useT() {
  const { lang } = useStore();
  return useCallback((key: Key, vars?: Record<string, string | number>) => translate(lang, key, vars), [lang]);
}

/** Returns a function that gives the live state of any slot. */
export function useSlotState(): (slot: Slot) => SlotState {
  const { mine, others, reportedUntil, blockedUntil, fullInfo, held } = useStore();
  const now = useNow();
  const all = useMemo(() => [...mine, ...others], [mine, others]);
  return useCallback((slot: Slot) => slotState(slot, all, now, reportedUntil[slot.id], blockedUntil[slot.id], fullInfo[slot.id], held[slot.id]), [all, now, reportedUntil, blockedUntil, fullInfo, held]);
}

/** Look up a lane or an area (they come from the server now, not from a hardcoded list). */
export function useCatalog() {
  const { areas, lanes } = useStore();
  return useMemo(
    () => ({
      areas,
      lanes,
      laneOf: (slot?: { laneId: string } | null) => lanes.find((l) => l.id === slot?.laneId),
      areaOf: (id?: string | { areaId: string } | null) => areas.find((a) => a.id === (typeof id === 'string' ? id : id?.areaId)),
    }),
    [areas, lanes],
  );
}
