import { conflict } from '../errors.js';
import { UNIQUE_VIOLATION } from '../db.js';

export const slot = (r) => ({
  code: r.code, laneId: r.lane_id, areaId: r.area_id, label: r.label, vehicle: r.vehicle, kind: r.kind,
  pricePerHour: r.price_per_hour, walkMin: r.walk_min, distanceM: r.distance_m, lat: r.lat, lng: r.lng,
  hours: r.hours, rules: r.rules, ownerDeviceId: r.owner_device_id, upi: r.upi, verified: r.verified, active: r.active,
});

// patch field (API name) -> column. Only these can ever be changed through update().
const UPDATABLE = { label: 'label', active: 'active', pricePerHour: 'price_per_hour', hours: 'hours', upi: 'upi', verified: 'verified' };

export function createSlotsRepository(db) {
  return {
    async list({ areaId, vehicle, kind, laneId, onlyVerified } = {}) {
      const { rows } = await db.query(
        `SELECT * FROM slots
          WHERE ($1::text IS NULL OR area_id = $1) AND ($2::text IS NULL OR vehicle = $2)
            AND ($3::text IS NULL OR kind = $3)    AND ($4::text IS NULL OR lane_id = $4)
            AND ($5::boolean IS NOT TRUE OR verified)
          ORDER BY code`,
        [areaId ?? null, vehicle ?? null, kind ?? null, laneId ?? null, onlyVerified ?? null],
      );
      return rows.map(slot);
    },

    async findByCode(code) {
      const { rows } = await db.query('SELECT * FROM slots WHERE code = $1', [code]);
      return rows[0] ? slot(rows[0]) : null;
    },

    async listByOwner(deviceId) {
      const { rows } = await db.query('SELECT * FROM slots WHERE owner_device_id = $1 ORDER BY code', [deviceId]);
      return rows.map(slot);
    },

    /** Next free code in an area, e.g. GP-DHA-301. Host slots start at 301. */
    async nextCode(areaId) {
      const { rows } = await db.query(
        `SELECT a.code_prefix,
                COALESCE(MAX(substr(s.code, 8)::int) FILTER (WHERE s.code IS NOT NULL), 0) AS highest
           FROM areas a LEFT JOIN slots s ON s.area_id = a.id
          WHERE a.id = $1 GROUP BY a.code_prefix`,
        [areaId],
      );
      if (!rows[0]) return null;
      return `GP-${rows[0].code_prefix}-${Math.max(rows[0].highest, 300) + 1}`;
    },

    async create(s) {
      try {
        const { rows } = await db.query(
          `INSERT INTO slots (code, lane_id, area_id, label, vehicle, kind, price_per_hour, walk_min, distance_m, lat, lng, hours, rules,
                              owner_device_id, upi, verified, active)
           VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17) RETURNING *`,
          [s.code, s.laneId, s.areaId, s.label, s.vehicle, s.kind, s.pricePerHour, s.walkMin, s.distanceM, s.lat, s.lng, s.hours,
            s.rules, s.ownerDeviceId, s.upi, s.verified, s.active],
        );
        return slot(rows[0]);
      } catch (err) {
        if (err.code === UNIQUE_VIOLATION) throw conflict('SLOT_CODE_TAKEN', 'That slot code was just taken. Please try again.');
        throw err;
      }
    },

    /** Deletes a slot that has never been used. A slot with booking history cannot be deleted: pause it instead. */
    async remove(code) {
      try {
        const { rowCount } = await db.query('DELETE FROM slots WHERE code = $1', [code]);
        return rowCount > 0;
      } catch (err) {
        if (err.code === '23503') throw conflict('SLOT_HAS_HISTORY', 'This slot has booking history, so it cannot be deleted. Pause it instead.');
        throw err;
      }
    },

    async update(code, patch) {
      const entries = Object.entries(patch).filter(([key, value]) => UPDATABLE[key] && value !== undefined);
      if (entries.length === 0) return this.findByCode(code);
      const sets = entries.map(([key], i) => `${UPDATABLE[key]} = $${i + 2}`).join(', ');
      const { rows } = await db.query(`UPDATE slots SET ${sets} WHERE code = $1 RETURNING *`, [code, ...entries.map(([, v]) => v)]);
      return rows[0] ? slot(rows[0]) : null;
    },
  };
}
