/** Only used by the demo tools. */
export function createDemoRepository(db) {
  return {
    /** Clears one device's vehicles, parking and reports (the "Reset demo" button). */
    async resetDevice(deviceId) {
      await db.query('DELETE FROM ride_requests WHERE device_id = $1', [deviceId]);
      await db.query('DELETE FROM reports WHERE device_id = $1', [deviceId]);
      await db.query('DELETE FROM sessions WHERE device_id = $1', [deviceId]);
      await db.query('DELETE FROM vehicles WHERE device_id = $1', [deviceId]);
    },
  };
}
