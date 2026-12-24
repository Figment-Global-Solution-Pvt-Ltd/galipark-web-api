import { api } from "@/api";
import { streamUrl } from "@/api/client";
import { SAMPLE_VEHICLES } from "@/data/seed";
import { translate } from "@/i18n";
import { errorMessage } from "@/lib/errors";
import { liveState } from "@/lib/status";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
// The app state. Data now lives on the server (Node + Postgres); this file loads it, keeps it fresh and wraps every
// server call in a small action. Pages call actions and read state, and never talk HTTP themselves.

export const MAX_VEHICLES = 4;
const REFRESH_MS = 8000; // safety poll when the live stream is not connected
const REFRESH_LIVE_MS = 30000; // slower safety poll while it is (the stream says when to reload)

const StoreContext = createContext(null);
const ClockContext = createContext(Date.now());

export function StoreProvider({ children }) {
  const [lang, setLangState] = useState(
    () => localStorage.getItem("galipark.lang") ?? "en",
  );
  const [areas, setAreas] = useState([]);
  const [lanes, setLanes] = useState([]);
  const [slots, setSlots] = useState([]);
  const [vehicles, setVehicles] = useState([]);
  const [mine, setMine] = useState([]); // my parking sessions, newest first
  const [clockOffset, setClockOffset] = useState(0); // server time minus this computer's time
  const [demoMode, setDemoMode] = useState(false);
  const [status, setStatus] = useState("loading"); // loading | ready | offline
  const [alert, setAlert] = useState(null); // { sessionId, kind: 'warn' | 'expired' }
  const [toast, setToast] = useState(null);
  const [live, setLive] = useState(false); // true while the live stream is connected

  const langRef = useRef(lang);
  langRef.current = lang;

  /** Loads everything that changes while people park. Called on a timer and after every action. */
  const refresh = useCallback(async () => {
    try {
      const [time, nextSlots, nextSessions, nextVehicles] = await Promise.all([
        api.time(),
        api.slots(),
        api.sessions(),
        api.vehicles(),
      ]);
      setClockOffset(Date.parse(time.now) - Date.now());
      setDemoMode(time.demoMode);
      setSlots(nextSlots);
      setMine(nextSessions);
      setVehicles(nextVehicles);
      setStatus("ready");
    } catch (err) {
      // keep showing the last data, but say we are offline when we have nothing at all
      setStatus((s) => (s === "ready" ? "ready" : "offline"));
      if (err.code !== "NETWORK") console.error(err);
    }
  }, []);

  /** Areas and lanes rarely change (an admin adds one), so they are loaded once and after admin changes. */
  const refreshCatalog = useCallback(async () => {
    const [nextAreas, nextLanes] = await Promise.all([
      api.areas(),
      api.lanes(),
    ]);
    setAreas(nextAreas);
    setLanes(nextLanes);
  }, []);

  useEffect(() => {
    refreshCatalog().catch(() => {});
    refresh();
    const onFocus = () => refresh();
    window.addEventListener("focus", onFocus);
    return () => window.removeEventListener("focus", onFocus);
  }, [refresh, refreshCatalog]);

  // Live stream: the server nudges us the moment anyone parks, leaves or reports, then we reload. If the stream drops,
  // the browser reconnects by itself and, until it does, the 8 second poll below keeps the screen fresh.
  useEffect(() => {
    if (typeof EventSource === "undefined") return undefined;
    let source = null;
    const open = () => {
      if (source) return;
      source = new EventSource(streamUrl());
      source.onopen = () => setLive(true);
      source.onerror = () => setLive(false);
      source.addEventListener("change", () => refresh());
    };
    const close = () => {
      source?.close();
      source = null;
      setLive(false);
    };
    // a tab nobody is looking at gives its connection back (browsers allow only a few per site), and catches up when shown again
    const onVisible = () => {
      if (document.visibilityState === "visible") {
        open();
        refresh();
      } else close();
    };
    if (document.visibilityState === "visible") open();
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      document.removeEventListener("visibilitychange", onVisible);
      close();
    };
  }, [refresh]);

  useEffect(() => {
    const id = setInterval(
      () => document.visibilityState === "visible" && refresh(),
      live ? REFRESH_LIVE_MS : REFRESH_MS,
    );
    return () => clearInterval(id);
  }, [refresh, live]);

  const actions = useMemo(() => {
    const t = (key, vars) => translate(langRef.current, key, vars);
    /** Runs a server call, then reloads. */
    const then = async (promise) => {
      const result = await promise;
      await refresh();
      return result;
    };

    return {
      refresh,
      refreshCatalog,
      showToast: (text, tone = "ok") =>
        setToast({ text, tone, id: Date.now() }),
      clearToast: () => setToast(null),
      /** Shows an API error as a toast, in the user's language when possible. */
      fail: (err) =>
        setToast({ text: errorMessage(t, err), tone: "warn", id: Date.now() }),
      setLang: (next) => {
        localStorage.setItem("galipark.lang", next);
        setLangState(next);
      },

      // ---- vehicles ----
      addVehicle: async (v) => {
        try {
          const vehicle = await then(api.addVehicle(v));
          return { ok: true, id: vehicle.id };
        } catch (err) {
          return { ok: false, error: err };
        }
      },
      removeVehicle: (id) => then(api.removeVehicle(id)),

      // ---- parking ----
      startSession: ({ slot, vehicle, durationMin }) =>
        then(
          api.startSession({
            slotCode: slot.id,
            vehicleId: vehicle.id,
            durationMin,
          }),
        ),
      extendSession: (id, addMin) => then(api.extendSession(id, addMin)),
      endSession: (id) => then(api.endSession(id)),
      markPaid: (id) => then(api.paySession(id)),
      reportSlot: (slotId, reason) => then(api.report(slotId, reason)),

      // ---- reminders (the screen decides when, see Layout) ----
      flag: (sessionId, kind) => setAlert({ sessionId, kind }),
      dismissAlert: () => setAlert(null),

      // ---- demo tools ----
      otherParks: () => then(api.demoOtherParks()),
      otherLeaves: () => then(api.demoOtherLeaves()),
      rushHour: () => then(api.demoRushHour()),
      skipTime: (min) => then(api.demoSkipTime(min)),
      loadSamples: async () => {
        for (const v of SAMPLE_VEHICLES)
          await api.addVehicle(v).catch(() => {}); // already saved or limit reached: fine
        await refresh();
      },
      resetDemo: async () => {
        await api.demoReset();
        localStorage.removeItem("galipark.alerted");
        setAlert(null);
        await refresh();
      },
    };
  }, [refresh, refreshCatalog]);

  const value = useMemo(
    () => ({
      lang,
      areas,
      lanes,
      slots,
      vehicles,
      mine,
      status,
      demoMode,
      clockOffset,
      live,
      alert,
      toast,
      actions,
    }),
    [
      lang,
      areas,
      lanes,
      slots,
      vehicles,
      mine,
      status,
      demoMode,
      clockOffset,
      live,
      alert,
      toast,
      actions,
    ],
  );

  return (
    <StoreContext.Provider value={value}>
      <ClockProvider offset={clockOffset}>{children}</ClockProvider>
    </StoreContext.Provider>
  );
}

/** One clock for the whole app (server time). It ticks every second so timers move. */
function ClockProvider({ offset, children }) {
  const [now, setNow] = useState(() => Date.now() + offset);
  useEffect(() => {
    const tick = () => setNow(Date.now() + offset);
    tick();
    const id = setInterval(tick, 1000);
    return () => clearInterval(id);
  }, [offset]);
  return <ClockContext.Provider value={now}>{children}</ClockContext.Provider>;
}

export function useStore() {
  const value = useContext(StoreContext);
  if (!value) throw new Error("StoreProvider is missing");
  return value;
}

/** Current time in ms, taken from the server's clock. */
export const useNow = () => useContext(ClockContext);

/** t('bay', { n: 14 }) -> "Bay 14" in the chosen language */
export function useT() {
  const { lang } = useStore();
  return useCallback((key, vars) => translate(lang, key, vars), [lang]);
}

/** Returns a function that gives the live state of any slot. */
export function useSlotState() {
  const now = useNow();
  return useCallback((slot) => liveState(slot, now), [now]);
}

/** Look up a lane or an area by id. */
export function useCatalog() {
  const { areas, lanes } = useStore();
  return useMemo(
    () => ({
      areas,
      lanes,
      laneOf: (slot) => lanes.find((l) => l.id === (slot?.laneId ?? slot)),
      areaOf: (slotOrId) =>
        areas.find((a) => a.id === (slotOrId?.areaId ?? slotOrId)),
    }),
    [areas, lanes],
  );
}
