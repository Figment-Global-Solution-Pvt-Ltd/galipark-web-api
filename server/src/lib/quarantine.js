import { config } from '../config.js';

const MIN = 60 * 1000;

/** Reasons that count towards pausing a slot. "occupied" has its own rule (30 minutes busy), "overstay" is for the city. */
export const QUARANTINE_REASONS = ['blocked', 'sign'];

/**
 * Circuit breaker against a lane that is really blocked or wrongly signed.
 * When 2 different devices report it within 30 minutes, the slot is paused for 2 hours.
 *
 * @param reports  reports of ONE slot: [{ deviceId, reason, createdAt: Date }]
 * @param now      Date
 * @returns        Date the pause ends, or undefined when the slot is not paused
 */
export function quarantineUntil(reports, now) {
  const { quarantineReports, quarantineWindowMin, quarantineMin } = config.rules;
  const relevant = reports
    .filter((r) => QUARANTINE_REASONS.includes(r.reason))
    .sort((a, b) => a.createdAt - b.createdAt);

  let until;
  for (let i = 0; i < relevant.length; i++) {
    // the window that ENDS at report i: which devices reported in the 30 minutes up to it?
    const end = relevant[i].createdAt.getTime();
    const devices = new Set(relevant.filter((r) => r.createdAt.getTime() <= end && end - r.createdAt.getTime() <= quarantineWindowMin * MIN).map((r) => r.deviceId));
    if (devices.size >= quarantineReports) {
      const candidate = new Date(end + quarantineMin * MIN);
      if (!until || candidate > until) until = candidate;
    }
  }
  return until && until > now ? until : undefined;
}
