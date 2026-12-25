import { config } from '../config.js';

const MIN = 60 * 1000;

/**
 * THE rule that decides if a bay is free. The mobile app and the website use the same one.
 *
 *   free      no running session
 *   occupied  a session is running and its time has not ended
 *   soon      time ended, still inside the grace period ("frees soon")
 *   over      grace period is over and the driver has not tapped "I've left" (an overstay)
 *   full      a shopkeeper or watchman marked the whole lane full (cars parked there without the app), for a while
 *   blocked   2 different drivers reported it blocked or wrongly signed: paused for 2 hours (see quarantine.js)
 *   stand     held for the autos of a shared auto stand (see standShare.js)
 *   reported  a driver reported it occupied (stays busy for 30 minutes)
 *   paused    the host paused it
 *
 * Nothing here needs a timer or a background job: the status is worked out from the clock every time it is asked.
 *
 * @param slot            { active }
 * @param activeSession   the running session on this slot, or undefined. { endsAt: Date }
 * @param now             Date
 * @param reportedUntil   Date | undefined
 * @param blockedUntil    Date | undefined
 * @param hold            { until: Date, keeper: string } | undefined, the lane's "full" mark
 * @param standHeld       { until?: Date } | undefined, this bay is the autos' share right now
 */
export function slotState(slot, activeSession, now, reportedUntil, blockedUntil, hold, standHeld) {
  if (!slot.active) return { status: 'paused' };

  if (activeSession) {
    const ends = activeSession.endsAt.getTime();
    const t = now.getTime();
    const graceEnds = ends + config.rules.graceMin * MIN;
    if (t < ends) return { status: 'occupied', session: activeSession, until: new Date(ends) };
    if (t < graceEnds) return { status: 'soon', session: activeSession, until: new Date(graceEnds) };
    return { status: 'over', session: activeSession, until: new Date(ends) };
  }

  if (blockedUntil && now < blockedUntil) return { status: 'blocked', until: blockedUntil };
  if (hold && now < hold.until) return { status: 'full', until: hold.until, keeper: hold.keeper };
  if (standHeld) return { status: 'stand', until: standHeld.until };
  if (reportedUntil && now < reportedUntil) return { status: 'reported', until: reportedUntil };
  return { status: 'free' };
}
