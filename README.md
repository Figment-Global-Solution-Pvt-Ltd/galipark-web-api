# GaliPark: website + API + database

> **New teammate or new Claude session? Read [CLAUDE.md](CLAUDE.md) first.** It explains what GaliPark is, why it exists, what is built, what is not verified, and how to work here.

Parking in Nagpur side lanes: scan a QR at a slot, pick a vehicle and time, the slot shows occupied for everyone.

| Folder | What | Stack |
|---|---|---|
| `web/` | Website (mobile friendly, QR scan page, admin portal) | React 19 + Vite, plain JS. Builds to static files in `web/dist` |
| `server/` | REST API | Node 22 + Express 5 |
| `server/db/` | Database schema and seed data (`schema.sql`, `seed-data.js`, `cli.js`) | PostgreSQL 15+ |
| `app/` | Android/iOS app (Expo SDK 58, React Native, TypeScript). Not hosted on the server, built as an APK with EAS. | Expo |
| `docs/` | Hosting and troubleshooting guides | |

**Hosting? Start with [docs/DEVOPS.md](docs/DEVOPS.md).** All configuration is environment based: see `server/.env.example`. Credentials for the team are in `CLAUDE.md` section 9a, so **this repo must stay private**.

## Quick start (local)

```bash
createdb galipark
cd server && cp .env.example .env && npm install && npm run db:setup && npm run dev   # API :4000
cd web && npm install && npm run dev                                                    # site :5173
```

Database commands (run in `server/`): `npm run db:schema` (tables), `db:seed` (areas, lanes, slots), `db:demo` (demo activity), `db:reset` (drops everything, local only).

## Mobile app (`app/`)

```bash
cd app && cp .env.example .env     # set EXPO_PUBLIC_API_URL to the API address
npm install && npx expo run:android && npx expo start --dev-client
```

Put your own Google Maps key in `app/app.json` (it holds `YOUR_GOOGLE_MAPS_API_KEY`, the real key is not in this repo). The app needs a development build, not Expo Go.

## Live deployment

- API (Render): https://galipark-api.onrender.com (`/health`, `/api/time`, `/api/slots`)
- Website (Vercel): https://galipark-web-api.vercel.app. The site is on a different domain than the API, so `web/.env.production` sets `VITE_API_URL`, and the API's `CORS_ORIGIN` must contain the site address.
- App: release builds use the Render API automatically (`app/src/api/client.ts`, `app/eas.json`). In development it uses your own computer.
