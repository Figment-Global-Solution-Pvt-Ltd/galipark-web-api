import { createHash } from 'node:crypto';
import { conflict } from '../errors.js';

const area = (r) => ({ id: r.id, name: r.name, landmark: r.landmark, lat: r.lat, lng: r.lng });
const lane = (r) => ({
  id: r.id, areaId: r.area_id, name: r.name, hint: r.hint, kind: r.kind, host: r.host_name,
  ownerDeviceId: r.owner_device_id, lat: r.lat, lng: r.lng, surveyed: r.surveyed ?? false, photoCount: r.photo_count ?? 0,
});

/** Areas and lanes. */
export function createCatalogRepository(db) {
  return {
    async listAreas() {
      const { rows } = await db.query('SELECT * FROM areas ORDER BY name');
      return rows.map(area);
    },

    async listLanes({ areaId } = {}) {
      const { rows } = await db.query(
        `SELECT l.*, EXISTS (SELECT 1 FROM lane_surveys s WHERE s.lane_id = l.id) AS surveyed,
                (SELECT count(*)::int FROM lane_photos p WHERE p.lane_id = l.id) AS photo_count
           FROM lanes l WHERE ($1::text IS NULL OR l.area_id = $1) ORDER BY l.id`, [areaId ?? null]);
      return rows.map(lane);
    },

    /** A survey on foot can correct where the lane really is. */
    async setLaneLocation(id, lat, lng) {
      await db.query('UPDATE lanes SET lat = $2, lng = $3 WHERE id = $1', [id, lat, lng]);
    },

    async findLane(id) {
      const { rows } = await db.query('SELECT * FROM lanes WHERE id = $1', [id]);
      return rows[0] ? lane(rows[0]) : null;
    },

    async createArea({ id, codePrefix, name, landmark, lat, lng }) {
      try {
        const { rows } = await db.query(
          'INSERT INTO areas (id, code_prefix, name, landmark, lat, lng) VALUES ($1,$2,$3,$4,$5,$6) RETURNING *', [id, codePrefix, name, landmark, lat, lng]);
        return area(rows[0]);
      } catch (err) {
        if (err.code === '23505') throw conflict('AREA_EXISTS', 'An area with this name or code prefix already exists');
        throw err;
      }
    },

    /** Adds a lane to an area. The id is made from the area code and the next number: L-SIT-11. */
    async createLane({ areaId, name, hint, kind, hostName, ownerDeviceId, lat, lng }) {
      const { rows: found } = await db.query('SELECT code_prefix FROM areas WHERE id = $1', [areaId]);
      if (!found[0]) return null;
      const prefix = found[0].code_prefix;
      const { rows: next } = await db.query(
        `SELECT COALESCE(MAX(substring(id from '[0-9]+$')::int), 0) + 1 AS n FROM lanes WHERE id ~ ('^L-' || $1 || '-[0-9]+$')`, [prefix]);
      const n = next[0].n;
      const { rows } = await db.query(
        `INSERT INTO lanes (id, area_id, name, hint, kind, host_name, owner_device_id, lat, lng) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9) RETURNING *`,
        [`L-${prefix}-${n}`, areaId, name || `Lane ${n}`, hint ?? '', kind, hostName ?? null, ownerDeviceId ?? null, lat, lng]);
      return lane(rows[0]);
    },

    /** The private lane a host's slots sit in (one per host per area). Created the first time. */
    async findOrCreateHostLane({ deviceId, areaId, hostName }) {
      const existing = await db.query('SELECT * FROM lanes WHERE owner_device_id = $1 AND area_id = $2', [deviceId, areaId]);
      if (existing.rows[0]) return lane(existing.rows[0]);

      const { rows: areas } = await db.query('SELECT * FROM areas WHERE id = $1', [areaId]);
      if (!areas[0]) return null; // the service turns this into a 404
      const id = `L-${areas[0].code_prefix}-H${createHash('sha1').update(deviceId).digest('hex').slice(0, 6).toUpperCase()}`;
      const { rows } = await db.query(
        `INSERT INTO lanes (id, area_id, name, hint, kind, host_name, owner_device_id, lat, lng)
         VALUES ($1, $2, 'Private space', $3, 'private', $4, $5, $6, $7)
         ON CONFLICT (owner_device_id, area_id) WHERE owner_device_id IS NOT NULL DO UPDATE SET host_name = EXCLUDED.host_name
         RETURNING *`,
        [id, areaId, `Inside ${hostName}'s property`, hostName, deviceId, areas[0].lat, areas[0].lng],
      );
      return lane(rows[0]);
    },
  };
}
