# How GaliPark fits together

```
Android app (Expo)  ─┐                                   ┌─ areas, lanes, slots
                     ├─ JSON over HTTPS ─> Node API ─────┤  vehicles (per device)
React website  ──────┘   (X-Device-Id)     (Express)     ├─ sessions (parking), reports
                                                          └─ PostgreSQL
```

## The idea in one paragraph

Scan the QR at a slot, pick a saved vehicle and a time, the slot shows as occupied for everyone, you get a reminder, "I've left" frees it. Public lane slots are free; private slots (a house owner's driveway) cost money (payment is simulated).

## Who am I? (no sign-in)

Each phone or browser creates a random **device id** once and sends it as the `X-Device-Id` header. The server stores vehicles and parking sessions against that id. Clearing the app data or browser storage = a new identity (old data is orphaned). Admin and host features: admin uses an `X-Admin-Key` header (`ADMIN_KEY`); the demo host screens act as the seeded host `demo-host-kulkarni`.

## Slot status

Computed on every read from the clock, never stored, so no background job exists.

| Status | Meaning |
|---|---|
| free | nobody parked |
| occupied | someone parked, time left |
| soon | time ended less than 10 minutes ago, "frees soon" |
| over | ended more than 10 minutes ago, still there |
| reported | somebody reported "occupied but shows free", marked busy for 30 minutes |
| paused | host switched the slot off |
| stand | held for the autos of a shared auto stand (`server/src/lib/standShare.js`) |

Every slot also carries `updatedAt` (the last time anyone parked, left or reported there). Live screens learn about changes through `GET /api/stream` (Server-Sent Events): after any successful write the server sends a small `change` nudge and the screen re-reads `/api/slots`. See `server/src/lib/events.js`.

The database enforces "one active parking per slot and per vehicle" with unique partial indexes, so two people scanning at the same instant cannot both win (one gets `409 SLOT_NOT_FREE`).

## The server (`server/`)

Layers, each only talks to the next: `routes` (HTTP, validation with zod) -> `services` (the rules) -> `repositories` (the **only** place with SQL) -> Postgres. `dto.js` decides what JSON looks like, so another driver's number plate is always masked (`MH 31 •• 9018`). Settings in `src/config.js`. Details: `server/README.md`.

Demo clock: `POST /api/demo/skip-time` moves the server clock forward (in memory). Clients read `GET /api/time` and use the difference, so countdowns and reminders follow it.

## The website (`web/`)

React 19 + Vite, plain JS. `src/api` (the only HTTP code) -> `src/store/AppStore.jsx` (loads and refreshes data every 8 seconds) -> pages. Booking is a seat map of the lane (like a cinema or metro seat picker). Scanning: `qr-scanner` for live camera, photo upload and typed code as fallbacks (`src/pages/Scan.jsx`). Map: Leaflet + OpenStreetMap, no API key.

## The app (repo root, `src/`)

Expo SDK 58, Expo Router, TypeScript. `src/api` (HTTP) -> `src/store/AppStore.tsx` (the same state shape the screens always used, now filled from the API; only language, onboarding and reminder flags stay on the phone) -> screens in `src/app`. Reminders are **local notifications** scheduled on the phone from the session end time. Maps: `react-native-maps` (Google Maps key in `app.json`).

## Where to change what

| I want to... | Edit |
|---|---|
| change the grace period, vehicle limit, durations | `server/src/config.js` |
| add a slot / lane / area | admin portal at `/admin` (website), or `server/db/seed-data.js` then `npm run db:seed` |
| change a database table | `server/db/schema.sql` + the matching repository in `server/src/repositories` (+ dto) |
| change what an endpoint returns | `server/src/services/dto.js`, then the mappers: `web/src/api/mappers.js`, `src/api/index.ts` |
| change colours | `web/src/styles/theme.css` and `src/theme.ts` (keep them equal) |
| change text/translations | `web/src/i18n.js`, `src/i18n.ts` (Hindi/Marathi for the newest web screens fall back to English) |

## Not built (be honest in the pitch)

Real payments, push notifications from a server, sign-in, checking that the driver is physically at the slot, a proper admin login, database migrations.
