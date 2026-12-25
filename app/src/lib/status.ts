import { colors } from '@/theme';
import type { Session, Slot, SlotState, Status } from '@/types';

export const GRACE_MS = 10 * 60 * 1000;
export const FRESH_MS = 45 * 60 * 1000; // same as the server's freshMin

/** A free slot nobody has confirmed lately is only "probably free". */
export function isProbablyFree(slot: Slot, state: SlotState, now: number): boolean {
  return state.status === 'free' && !(slot.confirmedAt && now - slot.confirmedAt <= FRESH_MS);
}

/**
 * A slot is free unless a session is running on it.
 * After the booked time ends there is a 10 minute grace period ("frees soon"),
 * then the slot is flagged as overstaying until the driver taps "I've left".
 */
export function slotState(slot: Slot, sessions: Session[], now: number, reportedUntil?: number, blockedUntil?: number, full?: { until: number; by?: string }, held?: boolean): SlotState {
  if (!slot.active) return { status: 'paused' };
  const s = sessions.find((x) => x.slotId === slot.id && x.status === 'active');
  if (s) {
    if (now < s.endsAt) return { status: 'occupied', session: s, until: s.endsAt };
    if (now < s.endsAt + GRACE_MS) return { status: 'soon', session: s, until: s.endsAt + GRACE_MS };
    return { status: 'over', session: s, until: s.endsAt };
  }
  // two different drivers reported it blocked: the server pauses it for 2 hours
  if (blockedUntil && now < blockedUntil) return { status: 'blocked', until: blockedUntil };
  if (full && now < full.until) return { status: 'full', until: full.until };
  if (held) return { status: 'stand' };
  if (reportedUntil && now < reportedUntil) return { status: 'reported', until: reportedUntil };
  return { status: 'free' };
}

export function isBookable(status: Status): boolean {
  return status === 'free';
}

export function tone(status: Status) {
  switch (status) {
    case 'free':
      return { fg: colors.free, bg: colors.freeSoft, icon: 'checkmark-circle' as const, key: 'stFree' as const };
    case 'occupied':
      return { fg: colors.busy, bg: colors.busySoft, icon: 'time' as const, key: 'stOccupied' as const };
    case 'soon':
      return { fg: colors.soon, bg: colors.soonSoft, icon: 'hourglass' as const, key: 'stSoon' as const };
    case 'over':
      return { fg: colors.over, bg: colors.overSoft, icon: 'alert-circle' as const, key: 'stOver' as const };
    case 'reported':
      return { fg: colors.busy, bg: colors.busySoft, icon: 'flag' as const, key: 'stReported' as const };
    case 'full':
      return { fg: colors.busy, bg: colors.busySoft, icon: 'storefront' as const, key: 'stFull' as const };
    case 'stand':
      return { fg: colors.stand, bg: colors.standSoft, icon: 'car' as const, key: 'stStand' as const };
    case 'blocked':
      return { fg: colors.off, bg: colors.offSoft, icon: 'ban' as const, key: 'stBlocked' as const };
    default:
      return { fg: colors.off, bg: colors.offSoft, icon: 'pause-circle' as const, key: 'stPaused' as const };
  }
}
