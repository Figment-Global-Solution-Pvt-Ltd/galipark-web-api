import { config } from '../config.js';
import { publicSessionDto } from './dto.js';

const MIN = 60 * 1000;

/** What NMC and the traffic police see: live use of the lanes and overstays. Vehicle numbers are masked. */
export function createCityService({ repos, slotsService, clock }) {
  return {
    /**
     * What the pilot has achieved, worked out from real parking sessions of the last 30 days (not sample data).
     * "Kerb metres" is an estimate: every vehicle parked in a side lane is one fewer on the main-road kerb.
     */
    async impact() {
      const now = clock();
      const since = new Date(now.getTime() - 30 * 24 * 60 * MIN);
      const sessions = await repos.sessions.listSince(since);
      const weekAgo = now.getTime() - 7 * 24 * 60 * MIN;

      const byHour = Array.from({ length: 24 }, (_, hour) => ({ hour, sessions: 0 }));
      for (const s of sessions) byHour[(new Date(s.startedAt.getTime() + 330 * MIN)).getUTCHours()].sessions += 1; // IST hour

      const active = sessions.filter((s) => s.status === 'active');
      const metres = (list) => Math.round(list.reduce((n, s) => n + config.kerbMetres[s.vehicleType], 0));
      const minutes = sessions.reduce((n, s) => n + s.durationMin, 0);
      const peakHour = [...byHour].sort((a, b) => b.sessions - a.sessions)[0];

      return {
        since: since.toISOString(),
        sessions: { last30Days: sessions.length, last7Days: sessions.filter((s) => s.startedAt.getTime() >= weekAgo).length, parkedNow: active.length },
        drivers: new Set(sessions.map((s) => s.deviceId)).size,
        cars: sessions.filter((s) => s.vehicleType === 'car').length,
        bikes: sessions.filter((s) => s.vehicleType === 'bike').length,
        avgStayMin: sessions.length ? Math.round(minutes / sessions.length) : 0,
        vehicleHoursOffMainRoad: Math.round(minutes / 6) / 10,
        kerbMetresFreedNow: metres(active),
        kerbMetresFreedTotal: metres(sessions),
        peakHourIst: peakHour && peakHour.sessions > 0 ? peakHour.hour : null,
        byHourIst: byHour,
        note: 'Kerb metres are an estimate (car 5 m, bike 1.8 m of main-road kerb per vehicle moved to a side lane).',
      };
    },

    async overview() {
      const now = clock();
      const slots = await repos.slots.list({ onlyVerified: true });
      const withState = await slotsService.withState(slots);
      const count = (status) => withState.filter((x) => x.state.status === status).length;

      const sessions = await repos.sessions.listActive();
      const slotOf = new Map(slots.map((s) => [s.code, s]));
      const overstays = sessions
        .filter((s) => now.getTime() >= s.endsAt.getTime() + config.rules.graceMin * MIN)
        .map((s) => ({
          ...publicSessionDto(s),
          slotCode: s.slotCode,
          areaId: slotOf.get(s.slotCode)?.areaId,
          minutesOver: Math.round((now.getTime() - s.endsAt.getTime()) / MIN),
        }))
        .sort((a, b) => b.minutesOver - a.minutesOver);

      const open = withState.filter((x) => x.state.status !== 'paused').length;
      const inUse = withState.length - count('free') - count('paused') - count('blocked');
      return {
        slots: { total: withState.length, free: count('free'), occupied: count('occupied') + count('soon') + count('reported'), overstay: count('over'), paused: count('paused'), blocked: count('blocked') },
        parkedNow: sessions.length,
        utilisationPct: open ? Math.round((inUse / open) * 100) : 0,
        overstays,
      };
    },
  };
}
