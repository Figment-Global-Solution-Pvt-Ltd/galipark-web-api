// The look of each status, and the live clock part of the free/busy rule.
// The server decides the status when it answers. Between two answers the clock keeps moving, so the screen
// applies the same time rule (occupied -> frees soon -> time over) to the session it was given.

export const GRACE_MS = 10 * 60 * 1000;
export const FRESH_MS = 45 * 60 * 1000; // same as the server's freshMin: a free slot stays "confirmed" this long

/** Live state of a slot: { status, until, session }. `slot` comes from the API, `now` from useNow(). */
export function liveState(slot, now) {
  const state = baseState(slot, now);
  // a free slot nobody has confirmed lately is only "probably free"
  if (state.status === 'free') state.probably = !(slot.confirmedAt && now - slot.confirmedAt <= FRESH_MS);
  return state;
}

function baseState(slot, now) {
  if (slot.status === 'paused') return { status: 'paused' };
  if (slot.status === 'full' && !slot.session) return now < slot.until ? { status: 'full', until: slot.until, keeper: slot.fullBy } : { status: 'free' };
  if (slot.status === 'blocked' && !slot.session) return now < slot.until ? { status: 'blocked', until: slot.until } : { status: 'free' };

  if (slot.status === 'stand' && !slot.session) return { status: 'stand', until: slot.until };

  if (slot.session) {
    const ends = slot.session.endsAt;
    if (now < ends) return { status: 'occupied', session: slot.session, until: ends };
    if (now < ends + GRACE_MS) return { status: 'soon', session: slot.session, until: ends + GRACE_MS };
    return { status: 'over', session: slot.session, until: ends };
  }

  if (slot.status === 'reported') {
    return now < slot.until ? { status: 'reported', until: slot.until } : { status: 'free' };
  }
  return { status: 'free' };
}

/** Colour class and translation key for each status. Status is always colour + icon + word. */
export const STATUS_LOOK = {
  free: { cls: 'free', key: 'stFree' },
  occupied: { cls: 'busy', key: 'stOccupied' },
  soon: { cls: 'soon', key: 'stSoon' },
  over: { cls: 'over', key: 'stOver' },
  reported: { cls: 'busy', key: 'stReported' },
  paused: { cls: 'off', key: 'stPaused' },
  blocked: { cls: 'off', key: 'stBlocked' },
  full: { cls: 'busy', key: 'stFull' },
  stand: { cls: 'stand', key: 'stStand' },
};

/** Reminder time: 10 minutes before the end (or halfway, for very short stays). */
export function warnMs(session) {
  return Math.min(10 * 60 * 1000, (session.endsAt - session.startedAt) / 2);
}
