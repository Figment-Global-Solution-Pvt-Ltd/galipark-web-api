# Repositories = the only place that talks to the database

Services call these methods and never write SQL. Each file implements one repository with `pg` queries
(schema in `db/schema.sql`). With no `DATABASE_URL` every query becomes `503 DATABASE_NOT_READY`.
If a column changes, change the query and the row mapper in the file here. Nothing outside this folder changes.

Shapes (JavaScript objects; dates are real `Date`s):

- Area     `{ id, name, landmark, lat, lng }`
- Lane     `{ id, areaId, name, hint, kind: 'public'|'private', host, ownerDeviceId, lat, lng }`
- Slot     `{ code, laneId, areaId, label, vehicle: 'car'|'bike', kind, pricePerHour, walkMin, distanceM, lat, lng, hours, rules: string[], ownerDeviceId, upi, verified, active }`
- Vehicle  `{ id, deviceId, number, nickname, type: 'car'|'bike', createdAt }`
- Session  `{ id, slotCode, deviceId, vehicleId, plate, vehicleType, startedAt, endsAt, durationMin, fee, paid, status: 'active'|'ended', endedAt }`
- Report   `{ id, slotCode, deviceId, reason, createdAt }`

Database rules the SQL must enforce (the services check them too, but only the database can stop two people at the same instant):

- one **active** session per slot   -> unique partial index on sessions(slot_code) where status = 'active'
  (on violation, throw `conflict('SLOT_NOT_FREE', ...)`)
- one **active** session per vehicle -> unique partial index on sessions(vehicle_id) where status = 'active'
- slot code is unique, vehicle number is unique per device
