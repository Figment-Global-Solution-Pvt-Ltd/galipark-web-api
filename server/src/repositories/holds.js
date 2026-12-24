const hold = (r) => ({ id: r.id, laneId: r.lane_id, keeper: r.keeper, startsAt: r.starts_at, until: r.until, releasedAt: r.released_at });

/** "Lane full" marks set by shopkeepers, and the keeper PIN of each lane. */
export function createHoldsRepository(db) {
  return {
    /** Marks that are still running for these lanes: Map(laneId -> { until, keeper }). */
    async listActive(laneIds, now) {
      if (laneIds.length === 0) return new Map();
      const { rows } = await db.query(
        `SELECT DISTINCT ON (lane_id) * FROM lane_holds WHERE lane_id = ANY($1) AND released_at IS NULL AND until > $2 ORDER BY lane_id, until DESC`, [laneIds, now]);
      return new Map(rows.map((r) => [r.lane_id, hold(r)]));
    },

    /** A new mark replaces an earlier one that is still running. */
    async start({ laneId, keeper, startsAt, until }) {
      await db.query('UPDATE lane_holds SET released_at = $2 WHERE lane_id = $1 AND released_at IS NULL', [laneId, startsAt]);
      const { rows } = await db.query('INSERT INTO lane_holds (lane_id, keeper, starts_at, until) VALUES ($1,$2,$3,$4) RETURNING *', [laneId, keeper, startsAt, until]);
      return hold(rows[0]);
    },

    async release(laneId, at) {
      const { rowCount } = await db.query('UPDATE lane_holds SET released_at = $2 WHERE lane_id = $1 AND released_at IS NULL AND until > $2', [laneId, at]);
      return rowCount > 0;
    },

    async getPinHash(laneId) {
      const { rows } = await db.query('SELECT keeper_pin_hash FROM lanes WHERE id = $1', [laneId]);
      return rows[0]?.keeper_pin_hash ?? null;
    },
    async setPinHash(laneId, hash) {
      await db.query('UPDATE lanes SET keeper_pin_hash = $2 WHERE id = $1', [laneId, hash]);
    },
    /** which lanes have a PIN (the admin sees "PIN set", never the PIN) */
    async lanesWithPin() {
      const { rows } = await db.query('SELECT id FROM lanes WHERE keeper_pin_hash IS NOT NULL');
      return new Set(rows.map((r) => r.id));
    },
  };
}
