import { clockControl } from '../clock.js';
import { calcFee } from '../lib/fee.js';

const MIN = 60 * 1000;
export const OTHER_DRIVERS_DEVICE = 'demo-other-drivers';
const FAKE_PLATES = ['MH31TU2204', 'MH49VW6613', 'MH31XY0952', 'MH40ZA4471', 'MH31BC7730', 'MH49DE1186'];
const pick = (list) => list[Math.floor(Math.random() * list.length)];

/**
 * Demo tools: act like other drivers so one screen can show the whole story.
 * Only mounted when DEMO_MODE=true (see routes/index.js).
 */
export function createDemoService({ repos, slotsService, clock }) {
  async function park(slot, minutes, agoMin = 1) {
    const now = clock();
    return repos.sessions.create({
      deviceId: OTHER_DRIVERS_DEVICE, slotCode: slot.code, vehicleId: null, plate: pick(FAKE_PLATES), vehicleType: slot.vehicle,
      startedAt: new Date(now.getTime() - agoMin * MIN), endsAt: new Date(now.getTime() + minutes * MIN),
      durationMin: minutes + agoMin, fee: calcFee(slot.pricePerHour, minutes + agoMin), paid: true,
    });
  }

  const freeSlots = async () => (await slotsService.list({})).filter((s) => s.status === 'free');

  return {
    /** A random free slot becomes occupied. */
    async otherParks() {
      const slot = pick(await freeSlots());
      if (!slot) return { slotCode: null };
      await park(slot, pick([30, 45, 60, 90]));
      return { slotCode: slot.code };
    },

    /** One of the other drivers leaves. */
    async otherLeaves() {
      const others = (await repos.sessions.listActive()).filter((s) => s.deviceId === OTHER_DRIVERS_DEVICE);
      const chosen = pick(others);
      if (!chosen) return { slotCode: null };
      await repos.sessions.update(chosen.id, { status: 'ended', endedAt: clock() });
      return { slotCode: chosen.slotCode };
    },

    /** About 70% of the free slots fill up at once. */
    async rushHour() {
      const free = await freeSlots();
      const take = free.slice(0, Math.ceil(free.length * 0.7));
      let filled = 0;
      for (const [i, slot] of take.entries()) {
        try { await park(slot, 25 + ((i * 13) % 80), 2); filled += 1; } catch { /* someone took it meanwhile */ }
      }
      return { filled };
    },

    /** Moves the SERVER clock forward (for everyone), so reminders and "time over" appear without waiting. */
    async skipTime(minutes) {
      clockControl.skip(minutes);
      return { offsetMin: clockControl.offsetMin };
    },

    /** Clears this device's vehicles and parking, and puts the clock back to real time. */
    async reset(deviceId) {
      await repos.demo.resetDevice(deviceId);
      clockControl.reset();
      return { ok: true };
    },
  };
}
