# GaliPark API

Node.js + Express (plain JavaScript) on PostgreSQL. The frontend is **not** connected yet: the website and the app still use their own hardcoded data.

```bash
brew services start postgresql@17     # once per restart of your Mac
createdb galipark                     # once
cd server
npm install
cp .env.example .env                  # DATABASE_URL=postgres://localhost:5432/galipark
npm run db:setup                      # tables + areas, lanes, slots + live demo activity
npm run dev                           # http://localhost:4000
npm test                              # 27 tests: rules, HTTP, and the real database
```

Database commands (all in `db/`): `db:schema` creates tables, `db:seed` loads areas/lanes/slots (safe to repeat), `db:demo` refreshes
the "other drivers" and last week's host bookings relative to now (run it again before a demo), `db:reset` drops everything and rebuilds
(refuses in production). The seed data is in `db/seed-data.js`: 6 areas, 15 lanes, 48 slots, 5 demo hosts. The API never imports it.

Without `DATABASE_URL` the server still starts and data endpoints answer `503 DATABASE_NOT_READY`.

**Demo hosts.** There is no sign-in, so a host is a device id. The seed owns these: `demo-host-kulkarni`, `demo-host-joshi`, `demo-host-deshmukh`,
`demo-host-patil`, `demo-host-agrawal`. Send one as `X-Device-Id` to see that host's dashboard (the website's host screens will use `demo-host-kulkarni`).

## How the code is organised (so a change touches as little as possible)

```
request  ->  routes/  ->  services/  ->  repositories/  ->  database
 (HTTP)     URLs, check   the rules      the ONLY place     Postgres
            the input     of parking     that has SQL       (later)
```

| Folder | Job | Change it when |
|---|---|---|
| `src/routes/` | URLs, status codes. No logic | a screen needs a new URL |
| `src/schemas.js` | What each request may contain | a form gets a new field |
| `src/services/` | The rules: who can park, fees, ownership | a rule changes (grace time, limits) |
| `src/services/dto.js` | The exact JSON that leaves the server | the frontend wants a different shape |
| `src/lib/slotState.js` | The free / occupied / frees soon / time over rule | the policy with NMC changes |
| `src/config.js` | Numbers: grace period, 4 vehicles, durations | you want to tune a rule |
| `src/repositories/` | Database access (empty for now, see its README) | the database changes |

**Typical changes**
- *Frontend needs one more field on a slot*: add it in `dto.js` (and in the repository query once the database exists).
- *New rule, for example "max 2 hours in public lanes"*: one `if` in `services/sessions.js` plus a test.
- *New screen with new data*: new route file + service function + repository method.
- *Database column renamed*: only `src/repositories/` changes. Services and the frontend do not notice.
- *Real accounts instead of anonymous devices*: only `middleware/deviceId.js` changes.

## Identity (no sign-in)

The phone or browser makes a random id once and sends it on every request: `X-Device-Id: <8-64 letters/numbers/-/_>`.
Vehicles, sessions and host slots belong to that id. The city view uses `X-Admin-Key` (set `ADMIN_KEY` in `.env`).

## Endpoints

JSON in, JSON out. Dates are ISO strings. Errors always look like `{ "error": { "code": "SLOT_NOT_FREE", "message": "..." } }`
(the frontend uses `code` for logic and translation).

| Method and path | Needs | What it does |
|---|---|---|
| `GET /health` | | Is the server up, is the database connected |
| `GET /api/areas` | | Sitabuldi, Dharampeth, Sadar ... |
| `GET /api/lanes?areaId=` | | Lanes in an area |
| `GET /api/slots?areaId=&vehicle=car\|bike&kind=public\|private&laneId=` | | Verified slots with live `status` and `until` |
| `GET /api/slots/:code` | | One slot. This is what a QR sticker opens |
| `POST /api/slots/:code/reports` `{ reason }` | device | One-tap report. `occupied` marks it busy for 30 minutes |
| `GET /api/vehicles` | device | My saved vehicles |
| `POST /api/vehicles` `{ number, nickname?, type }` | device | Save a vehicle (max 4) |
| `DELETE /api/vehicles/:id` | device | Remove (not while parked) |
| `GET /api/sessions?status=active\|ended` | device | My parking, newest first |
| `POST /api/sessions` `{ slotCode, vehicleId, durationMin }` | device | **Start parking** (scan, register) |
| `GET /api/sessions/:id` | device | One of my sessions |
| `POST /api/sessions/:id/extend` `{ addMin }` | device | Add time |
| `POST /api/sessions/:id/end` | device | "I've left": the slot is free again |
| `POST /api/sessions/:id/pay` | device | Mark paid. **Demo only**, trusts the app |
| `GET /api/host/dashboard` | device | Earnings (today, month, 7 days) and recent bookings |
| `GET /api/host/slots` | device | My listed spaces with live status |
| `POST /api/host/slots` | device | List a space inside my own property |
| `PATCH /api/host/slots/:code` `{ active?, pricePerHour?, hours?, upi? }` | device | Pause / resume / edit |
| `GET /api/city/overview` | admin key | Slots in use, utilisation, overstays (masked numbers) |

Error codes: `VALIDATION_FAILED`, `DEVICE_ID_REQUIRED`, `ADMIN_KEY_REQUIRED`, `SLOT_NOT_FOUND`, `SLOT_NOT_FREE`,
`VEHICLE_NOT_FOUND`, `VEHICLE_TYPE_MISMATCH`, `VEHICLE_PARKED`, `PLATE_INVALID`, `PLATE_DUPLICATE`, `MAX_VEHICLES`,
`DURATION_INVALID`, `SESSION_NOT_FOUND`, `SESSION_ENDED`, `RATE_LIMITED`, `DATABASE_NOT_READY`.

## Good to know

- **No background job.** "Free" is never stored. A slot is free when it has no active session, and `occupied / frees soon / time over`
  are worked out from the clock on every read. The driver's reminder runs on the phone.
- **Privacy.** Anyone but the owner only ever gets a masked number (`MH 31 •• 1234`) and no ids.
- **Not built yet (on purpose):** real payments and host confirmation, remote push, location check and signed QR codes
  (the plan for stopping a photographed QR), the admin web dashboard, verification of new host slots by an admin
  (`AUTO_VERIFY_HOST_SLOTS=false` already makes new slots wait).
- **The city impact "before / after" charts** are sample data in the frontend. This API only returns what it can really measure.

## Database notes

- Tables: `areas`, `lanes`, `slots`, `vehicles`, `sessions`, `reports` (`db/schema.sql`, snake_case; repositories convert to camelCase).
- Two unique partial indexes decide races: one **active** session per slot and per vehicle. A test fires two scans at the same moment: exactly one wins, the other gets `409 SLOT_NOT_FREE`.
- A session keeps a copy of the plate, so history survives a deleted vehicle.
- Public slots are always free (a CHECK constraint), only private slots carry a price.
- Slot codes: `GP-<area prefix>-<3 digits>`; slots listed by hosts start at 301 in their area.
