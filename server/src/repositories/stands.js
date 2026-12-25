const stand = (r) => ({
  laneId: r.lane_id, name: r.name, autosTotal: r.autos_total, autosPerBay: r.autos_per_bay, maxBays: r.max_bays, reserve: r.reserve,
  peaks: r.peaks, maxStayMin: r.max_stay_min, agreedCount: r.agreed_count, createdAt: r.created_at,
});
const ride = (r) => ({ id: r.id, laneId: r.lane_id, sessionId: r.session_id, deviceId: r.device_id, createdAt: r.created_at, autoNo: r.auto_no, acceptedAt: r.accepted_at });
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Shared auto stands: the written arrangement, which autos are away, and passengers asking for an auto. */
export function createStandsRepository(db) {
  return {
    async listByLanes(laneIds) {
      if (laneIds.length === 0) return [];
      const { rows } = await db.query('SELECT * FROM lane_stands WHERE lane_id = ANY($1)', [laneIds]);
      return rows.map(stand);
    },
    async list() {
      const { rows } = await db.query('SELECT * FROM lane_stands ORDER BY lane_id');
      return rows.map(stand);
    },
    async find(laneId) {
      const { rows } = await db.query('SELECT * FROM lane_stands WHERE lane_id = $1', [laneId]);
      return rows[0] ? stand(rows[0]) : null;
    },
    async save(s) {
      const { rows } = await db.query(
        `INSERT INTO lane_stands (lane_id, name, autos_total, autos_per_bay, max_bays, reserve, peaks, max_stay_min, agreed_count)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9)
         ON CONFLICT (lane_id) DO UPDATE SET name=$2, autos_total=$3, autos_per_bay=$4, max_bays=$5, reserve=$6, peaks=$7, max_stay_min=$8, agreed_count=$9
         RETURNING *`,
        [s.laneId, s.name, s.autosTotal, s.autosPerBay, s.maxBays, s.reserve, s.peaks, s.maxStayMin, s.agreedCount]);
      return stand(rows[0]);
    },
    async remove(laneId) {
      await db.query('DELETE FROM stand_autos WHERE lane_id = $1', [laneId]);
      const { rowCount } = await db.query('DELETE FROM lane_stands WHERE lane_id = $1', [laneId]);
      return rowCount > 0;
    },

    /** autos that said "I am leaving". No row = the auto is counted as here. */
    async listOut(laneIds) {
      if (laneIds.length === 0) return [];
      const { rows } = await db.query('SELECT * FROM stand_autos WHERE lane_id = ANY($1)', [laneIds]);
      return rows.map((r) => ({ laneId: r.lane_id, autoNo: r.auto_no, outAt: r.out_at }));
    },
    async setOut(laneId, autoNo, at) {
      await db.query('INSERT INTO stand_autos (lane_id, auto_no, out_at) VALUES ($1,$2,$3) ON CONFLICT (lane_id, auto_no) DO UPDATE SET out_at = $3', [laneId, autoNo, at]);
    },
    async setHere(laneId, autoNo) {
      await db.query('DELETE FROM stand_autos WHERE lane_id = $1 AND auto_no = $2', [laneId, autoNo]);
    },

    async createRide({ laneId, sessionId, deviceId, createdAt }) {
      const { rows } = await db.query('INSERT INTO ride_requests (lane_id, session_id, device_id, created_at) VALUES ($1,$2,$3,$4) RETURNING *', [laneId, sessionId, deviceId, createdAt]);
      return ride(rows[0]);
    },
    /** the newest request of one parking session since a moment */
    async latestRide(sessionId, since) {
      if (!UUID.test(sessionId)) return null;
      const { rows } = await db.query('SELECT * FROM ride_requests WHERE session_id = $1 AND created_at >= $2 ORDER BY created_at DESC LIMIT 1', [sessionId, since]);
      return rows[0] ? ride(rows[0]) : null;
    },
    async listWaitingRides(laneId, since) {
      const { rows } = await db.query('SELECT * FROM ride_requests WHERE lane_id = $1 AND accepted_at IS NULL AND created_at >= $2 ORDER BY created_at', [laneId, since]);
      return rows.map(ride);
    },
    /** only one auto can take a passenger: the WHERE clause decides who was first */
    async takeRide(laneId, rideId, autoNo, at, since) {
      if (!UUID.test(rideId)) return null;
      const { rows } = await db.query(
        'UPDATE ride_requests SET auto_no = $3, accepted_at = $4 WHERE id = $2 AND lane_id = $1 AND accepted_at IS NULL AND created_at >= $5 RETURNING *',
        [laneId, rideId, autoNo, at, since]);
      return rows[0] ? ride(rows[0]) : null;
    },
    async rideCounts(laneId) {
      const { rows } = await db.query('SELECT count(*)::int AS asked, count(accepted_at)::int AS taken FROM ride_requests WHERE lane_id = $1', [laneId]);
      return rows[0];
    },
  };
}
