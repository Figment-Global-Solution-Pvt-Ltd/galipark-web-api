# GaliPark: website + API + database

Parking in Nagpur side lanes: scan a QR at a slot, pick a vehicle and time, the slot shows occupied for everyone.

| Folder | What | Stack |
|---|---|---|
| `web/` | Website (mobile friendly, QR scan page, admin portal) | React 19 + Vite, plain JS. Builds to static files in `web/dist` |
| `server/` | REST API | Node 22 + Express 5 |
| `server/db/` | Database schema and seed data (`schema.sql`, `seed-data.js`, `cli.js`) | PostgreSQL 15+ |
| `docs/` | Hosting and troubleshooting guides | |

**Hosting? Start with [docs/DEVOPS.md](docs/DEVOPS.md).** All configuration is environment based: see `server/.env.example`. No secrets are in this repo.

## Quick start (local)

```bash
createdb galipark
cd server && cp .env.example .env && npm install && npm run db:setup && npm run dev   # API :4000
cd web && npm install && npm run dev                                                    # site :5173
```

Database commands (run in `server/`): `npm run db:schema` (tables), `db:seed` (areas, lanes, slots), `db:demo` (demo activity), `db:reset` (drops everything, local only).
