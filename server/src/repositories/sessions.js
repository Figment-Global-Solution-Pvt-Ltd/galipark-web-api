import { conflict } from '../errors.js';
import { UNIQUE_VIOLATION } from '../db.js';

const session = (r) => ({
  id: r.id, slotCode: r.slot_code, deviceId: r.device_id, vehicleId: r.vehicle_id, plate: r.plate, vehicleType: r.vehicle_type,
  startedAt: r.started_at, endsAt: r.ends_at, durationMin: r.duration_min, fee: r.fee, paid: r.paid, status: r.status, endedAt: r.ended_at,
});

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const UPDATABLE = { endsAt: 'ends_at', durationMin: 'duration_min', fee: 'fee', paid: 'paid', status: 'status', endedAt: 'ended_at' };

export function createSessionsRepository(db) {
  const many = async (sql, params) => (await db.query(sql, params)).rows.map(session);
  const one = async (sql, params) => {
    const { rows } = await db.query(sql, params);
    return rows[0] ? session(rows[0]) : null;
  };

  return {
    findById: (id) => (UUID.test(id) ? one('SELECT * FROM sessions WHERE id = $1', [id]) : null),

    /** The unique indexes decide who wins when two people scan the same slot at the same moment. */
    async create(s) {
      try {
        return await one(
          `INSERT INTO sessions (slot_code, device_id, vehicle_id, plate, vehicle_type, started_at, ends_at, duration_min, fee, paid)
           VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10) RETURNING *`,
          [s.slotCode, s.deviceId, s.vehicleId, s.plate, s.vehicleType, s.startedAt, s.endsAt, s.durationMin, s.fee, s.paid],
        );
      } catch (err) {
        if (err.code === UNIQUE_VIOLATION) {
          if (err.constraint === 'sessions_one_active_per_vehicle') throw conflict('VEHICLE_PARKED', 'This vehicle is already parked somewhere');
          throw conflict('SLOT_NOT_FREE', 'Someone just took this slot. Please pick another.');
        }
        throw err;
      }
    },

    async update(id, patch) {
      const entries = Object.entries(patch).filter(([key, value]) => UPDATABLE[key] && value !== undefined);
      const sets = entries.map(([key], i) => `${UPDATABLE[key]} = $${i + 2}`).join(', ');
      return one(`UPDATE sessions SET ${sets} WHERE id = $1 RETURNING *`, [id, ...entries.map(([, v]) => v)]);
    },

    findActiveBySlot: (slotCode) => one(`SELECT * FROM sessions WHERE slot_code = $1 AND status = 'active'`, [slotCode]),
    findActiveByVehicle: (vehicleId) => one(`SELECT * FROM sessions WHERE vehicle_id = $1 AND status = 'active'`, [vehicleId]),
    listActiveBySlots: (slotCodes) => many(`SELECT * FROM sessions WHERE status = 'active' AND slot_code = ANY($1)`, [slotCodes]),

    listByDevice: (deviceId, status) =>
      many('SELECT * FROM sessions WHERE device_id = $1 AND ($2::text IS NULL OR status = $2) ORDER BY started_at DESC', [deviceId, status ?? null]),

    listBySlotsSince: (slotCodes, since) =>
      many('SELECT * FROM sessions WHERE slot_code = ANY($1) AND started_at >= $2 ORDER BY started_at DESC', [slotCodes, since]),

    listSince: (since) => many('SELECT * FROM sessions WHERE started_at >= $1 ORDER BY started_at', [since]),

    /** the last time anything happened on each slot (someone parked or left): Map(slotCode -> Date) */
    async lastActivityBySlots(slotCodes) {
      const { rows } = await db.query(
        `SELECT slot_code, MAX(GREATEST(started_at, COALESCE(ended_at, started_at))) AS at FROM sessions WHERE slot_code = ANY($1) GROUP BY slot_code`, [slotCodes]);
      return new Map(rows.map((r) => [r.slot_code, r.at]));
    },

    /** sessions that started or ended since a moment (for the public activity feed) */
    listTouchedSince: (since) =>
      many(`SELECT * FROM sessions WHERE started_at >= $1 OR ended_at >= $1 ORDER BY GREATEST(started_at, COALESCE(ended_at, started_at)) DESC LIMIT 200`, [since]),

    listActive: () => many(`SELECT * FROM sessions WHERE status = 'active' ORDER BY ends_at`, []),
  };
}
