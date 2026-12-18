import { conflict } from '../errors.js';
import { UNIQUE_VIOLATION } from '../db.js';

const vehicle = (r) => ({ id: r.id, deviceId: r.device_id, number: r.number, nickname: r.nickname, type: r.type, createdAt: r.created_at });

// a malformed id (not a uuid) can never match, so treat it as "not found" instead of a database error
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function createVehiclesRepository(db) {
  return {
    async listByDevice(deviceId) {
      const { rows } = await db.query('SELECT * FROM vehicles WHERE device_id = $1 ORDER BY created_at, id', [deviceId]);
      return rows.map(vehicle);
    },

    async findById(deviceId, id) {
      if (!UUID.test(id)) return null;
      const { rows } = await db.query('SELECT * FROM vehicles WHERE device_id = $1 AND id = $2', [deviceId, id]);
      return rows[0] ? vehicle(rows[0]) : null;
    },

    async create({ deviceId, number, nickname, type }) {
      try {
        const { rows } = await db.query(
          'INSERT INTO vehicles (device_id, number, nickname, type) VALUES ($1,$2,$3,$4) RETURNING *', [deviceId, number, nickname, type]);
        return vehicle(rows[0]);
      } catch (err) {
        if (err.code === UNIQUE_VIOLATION) throw conflict('PLATE_DUPLICATE', 'This number is already saved');
        throw err;
      }
    },

    async remove(deviceId, id) {
      await db.query('DELETE FROM vehicles WHERE device_id = $1 AND id = $2', [deviceId, id]);
    },
  };
}
