const survey = (r) => ({
  laneId: r.lane_id, surveyedAt: r.surveyed_at, surveyor: r.surveyor, widthM: r.width_m === null ? null : Number(r.width_m), lit: r.lit,
  noParkingSign: r.no_parking_sign, fitsCar: r.fits_car, fitsBike: r.fits_bike, entranceNote: r.entrance_note, notes: r.notes,
});
const photoMeta = (r) => ({ id: r.id, laneId: r.lane_id, kind: r.kind, mime: r.mime, createdAt: r.created_at });

/** Field survey of a lane (what was seen on foot) and its photos. */
export function createSurveysRepository(db) {
  return {
    async find(laneId) {
      const { rows } = await db.query('SELECT * FROM lane_surveys WHERE lane_id = $1', [laneId]);
      return rows[0] ? survey(rows[0]) : null;
    },

    async save(s) {
      const { rows } = await db.query(
        `INSERT INTO lane_surveys (lane_id, surveyed_at, surveyor, width_m, lit, no_parking_sign, fits_car, fits_bike, entrance_note, notes)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
         ON CONFLICT (lane_id) DO UPDATE SET surveyed_at = $2, surveyor = $3, width_m = $4, lit = $5, no_parking_sign = $6,
           fits_car = $7, fits_bike = $8, entrance_note = $9, notes = $10
         RETURNING *`,
        [s.laneId, s.surveyedAt, s.surveyor, s.widthM, s.lit, s.noParkingSign, s.fitsCar, s.fitsBike, s.entranceNote, s.notes]);
      return survey(rows[0]);
    },

    async listPhotos(laneId) {
      const { rows } = await db.query('SELECT id, lane_id, kind, mime, created_at FROM lane_photos WHERE lane_id = $1 ORDER BY created_at', [laneId]);
      return rows.map(photoMeta);
    },

    async countPhotos(laneId) {
      const { rows } = await db.query('SELECT count(*)::int AS n FROM lane_photos WHERE lane_id = $1', [laneId]);
      return rows[0].n;
    },

    async addPhoto({ laneId, kind, mime, bytes }) {
      const { rows } = await db.query('INSERT INTO lane_photos (lane_id, kind, mime, bytes) VALUES ($1,$2,$3,$4) RETURNING id, lane_id, kind, mime, created_at', [laneId, kind, mime, bytes]);
      return photoMeta(rows[0]);
    },

    /** The picture itself: { mime, bytes } or null. */
    async photoData(id) {
      if (!/^[0-9a-f-]{36}$/i.test(id)) return null;
      const { rows } = await db.query('SELECT mime, bytes FROM lane_photos WHERE id = $1', [id]);
      return rows[0] ?? null;
    },

    async deletePhoto(id) {
      if (!/^[0-9a-f-]{36}$/i.test(id)) return false;
      const { rowCount } = await db.query('DELETE FROM lane_photos WHERE id = $1', [id]);
      return rowCount > 0;
    },
  };
}
