import { config } from '../config.js';
import { publicSessionDto } from './dto.js';

const MIN = 60 * 1000;

/** What NMC and the traffic police see: live use of the lanes and overstays. Vehicle numbers are masked. */
export function createCityService({ repos, slotsService, clock }) {
  return {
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
      const inUse = withState.length - count('free') - count('paused');
      return {
        slots: { total: withState.length, free: count('free'), occupied: count('occupied') + count('soon') + count('reported'), overstay: count('over'), paused: count('paused') },
        parkedNow: sessions.length,
        utilisationPct: open ? Math.round((inUse / open) * 100) : 0,
        overstays,
      };
    },
  };
}
