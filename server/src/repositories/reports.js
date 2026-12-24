export function createReportsRepository(db) {
  return {
    async create({ slotCode, deviceId, reason, createdAt }) {
      const { rows } = await db.query(
        'INSERT INTO reports (slot_code, device_id, reason, created_at) VALUES ($1,$2,$3,$4) RETURNING *', [slotCode, deviceId, reason, createdAt]);
      return { id: rows[0].id, slotCode, deviceId, reason, createdAt: rows[0].created_at };
    },

    /** every report on these slots since a moment (the slots service works out busy / blocked from them) */
    async listSince(slotCodes, since) {
      const { rows } = await db.query(
        `SELECT * FROM reports WHERE reason IN ('occupied', 'free', 'blocked', 'sign') AND slot_code = ANY($1) AND created_at >= $2`, [slotCodes, since]);
      return rows.map((r) => ({ id: r.id, slotCode: r.slot_code, deviceId: r.device_id, reason: r.reason, createdAt: r.created_at }));
    },
  };
}
