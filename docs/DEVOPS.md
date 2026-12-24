# GaliPark: hosting guide for the DevOps engineer

> Paste this whole file into Claude (or read it yourself). It is written so that someone who has never seen the project can host it.
> Everything below was written against the real code. Items marked **NOT TESTED** have not been run by the author, check them.

## 1. What you are hosting (30-second version)

GaliPark has **three parts**. Only two of them run on your server.

| Part | What it is | Where it runs |
|---|---|---|
| **Database** | PostgreSQL 15+ (developed on 17). One database called `galipark`. | Your server or a managed Postgres (RDS, Supabase, Neon, ...) |
| **API** | Node.js 22 + Express 5. Folder `server/`. Plain JSON over HTTP. | Your server, one process, port 4000 |
| **Website** | React + Vite single page app. Folder `web/`. Builds to static files in `web/dist`. | Any static file host (nginx, S3 + CloudFront, Netlify ...) |
| Android app | Expo / React Native. Folder `/` (repo root). Built in the cloud by EAS, shipped as an APK. | Not on your server. It only calls the API over HTTPS. |

```
 phone app (APK) ──┐
                   ├── HTTPS ──> nginx ──┬── /        -> web/dist (static files, SPA fallback)
 browser (website) ┘                     └── /api/*   -> Node API :4000 ──> PostgreSQL :5432
```

Recommended: **one domain** for site and API (for example `https://galipark.example.com`, with `/api` proxied to Node). Then the website needs no extra config and there is no CORS to manage. The mobile app calls the same domain.

## 2. What we need from you (checklist)

Please confirm or provide each of these. Items 1-5 are needed before anything can go live.

1. **A server** (Linux VM, 1 vCPU / 1 GB RAM is enough for the demo) with Node.js 22 or newer, or Docker.
2. **A domain name** and DNS access, pointed at the server.
3. **HTTPS certificate** (Let's Encrypt is fine). **HTTPS is mandatory, not optional**, because:
   - the browser camera (QR scanner) only works on https,
   - iOS and Android release builds block plain http API calls,
   - reminders and location features need a secure context.
4. **PostgreSQL**: a database `galipark`, a user with full rights on it, and the connection string (`DATABASE_URL`).
5. **A strong `ADMIN_KEY`** (random, 24+ characters). Share it only with the team, it unlocks the admin portal and city view.
6. SSH / deploy access for the person who will redeploy, or a CI pipeline.
7. A **backup plan** for Postgres (daily `pg_dump` is enough for the hackathon).
8. Somewhere to read **logs** (the API writes to stdout; systemd/pm2/docker logs are fine).
9. For the Android build (done by the app developer, not you): an Expo account. You only need to tell them the final API URL.
10. Optional: monitoring on `GET /health` (see section 8).

## 3. Environment variables (API, `server/.env`)

The API reads these from the environment (a `.env` file next to `package.json` is loaded automatically). Copy `server/.env.example` and edit.

| Variable | Production value | Meaning |
|---|---|---|
| `NODE_ENV` | `production` | |
| `PORT` | `4000` | Port the API listens on. Keep it internal (not open to the internet), nginx forwards to it. |
| `DATABASE_URL` | `postgres://USER:PASSWORD@HOST:5432/galipark` | **Required.** Without it the API starts but every data call returns 503 `DATABASE_NOT_READY`. Add `?sslmode=require` for managed databases that need SSL. **NOT TESTED with SSL**: the code uses the plain `pg` driver defaults, if your provider needs a custom CA tell the developer. |
| `ADMIN_KEY` | long random string | Protects `/api/admin/*` and `/api/city/overview`. **If empty, the admin area is open to everyone.** |
| `CORS_ORIGIN` | `https://galipark.example.com` | Comma separated list of website origins allowed to call the API from a browser. Not needed if site and API share a domain, but set it anyway. The mobile app is not affected by CORS. |
| `DEMO_MODE` | `false` for real users, `true` for the hackathon demo | `true` enables `/api/demo/*` (fake other drivers, skip time, reset). With `true`, **anyone can call those endpoints.** Use `true` only while judges are testing, and know that it lets anybody free slots and move the clock. |
| `AUTO_VERIFY_HOST_SLOTS` | `true` (demo) / `false` (real) | `true`: a slot a host lists appears immediately. `false`: waits for an admin to verify. |
| `TRUST_PROXY` | `1` when behind nginx | **Important.** Without it every visitor appears to come from the proxy's IP and they all share one rate limit. |
| `RATE_LIMIT_PER_MIN` | `600` (default) | Requests per visitor IP per minute. One open app uses about 40/min. Many people on one Wi-Fi share one IP, so do not set it low. |

Website build variables (set when running `npm run build` in `web/`, they are baked into the files):

| Variable | Value | Meaning |
|---|---|---|
| `VITE_API_URL` | empty (default) | Leave empty when `/api` is proxied on the same domain. Set to `https://api.example.com` only if the API is on a different domain (then also set `CORS_ORIGIN`). |
| `VITE_PUBLIC_URL` | `https://galipark.example.com` | Makes printed QR stickers hold `https://galipark.example.com/slot/GP-SIT-014`, so any phone camera opens the website. Without it stickers hold `galipark://slot/CODE` which only the app understands. |

Mobile app build variable (set in `eas.json`, done by the app developer): `EXPO_PUBLIC_API_URL=https://galipark.example.com` (no trailing slash, **no `/api`**, the app adds the paths itself).

## 4. Build and run, step by step

Commands assume the repo is in `/srv/galipark`.

### 4.1 Database

```bash
sudo -u postgres psql -c "CREATE USER galipark WITH PASSWORD 'CHANGE_ME';"
sudo -u postgres psql -c "CREATE DATABASE galipark OWNER galipark;"
```

### 4.2 API

```bash
cd /srv/galipark/server
npm ci --omit=dev          # installs only what the API needs
cp .env.example .env       # then edit: DATABASE_URL, ADMIN_KEY, CORS_ORIGIN, DEMO_MODE, TRUST_PROXY=1
npm run db:schema          # creates tables. Safe to run again.
npm run db:seed            # loads areas, lanes and slots (about 8 areas, 25 lanes, 94 slots). Safe to run again.
npm run db:demo            # OPTIONAL, demo only: fake "other drivers" parked now + a week of host history
npm start                  # listens on PORT. Run under a process manager (4.4).
```

Notes:
- `db:seed` is **idempotent** (it updates the same rows). `db:demo` **replaces** the fake drivers' sessions each time it runs, re-run it before a demo so the lanes look busy.
- **Never run `npm run db:reset` in production.** It drops every table.
- **Updating an existing database:** after pulling a new version run `npm run db:schema` again. It only creates what is missing (the field survey added tables `lane_surveys` and `lane_photos`). Lane photos live in the database (about 100 KB each), so include them in backups.
- There is no migration tool yet. `db/schema.sql` uses `CREATE TABLE IF NOT EXISTS`, so a later schema change needs a manual SQL change. Ask the developer for the SQL.
- Tests (optional, they need a database and **write test rows**, run against a copy, not production): `npm test`.

### 4.3 Website

```bash
cd /srv/galipark/web
npm ci
VITE_PUBLIC_URL=https://galipark.example.com npm run build     # output: web/dist
```

Copy or point nginx at `web/dist`. It is a single page app, so **unknown paths must return `index.html`** (see `try_files` below), otherwise refreshing `/book/GP-SIT-014` gives a 404.

### 4.4 Keep the API running (pick one)

systemd (`/etc/systemd/system/galipark-api.service`):

```ini
[Unit]
Description=GaliPark API
After=network.target postgresql.service

[Service]
WorkingDirectory=/srv/galipark/server
ExecStart=/usr/bin/node --env-file=/srv/galipark/server/.env src/index.js
Restart=always
User=galipark
Environment=NODE_ENV=production

[Install]
WantedBy=multi-user.target
```

or pm2: `cd server && pm2 start "npm start" --name galipark-api && pm2 save`.

**Run exactly ONE instance of the API.** Two things live in the process memory: the rate limiter counters and the demo clock offset ("skip time"). Several instances would behave inconsistently. (Slot booking itself is safe, the database decides who wins a race.) One instance handles the expected load comfortably.

### 4.5 nginx (example)

```nginx
server {
  listen 443 ssl http2;
  server_name galipark.example.com;
  # ssl_certificate / ssl_certificate_key: from certbot

  root /srv/galipark/web/dist;
  index index.html;

  location /api/ {
    proxy_pass http://127.0.0.1:4000;
    proxy_set_header Host $host;
    proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
    proxy_set_header X-Forwarded-Proto $scheme;
  }
  # live stream (Server-Sent Events): do not buffer, allow long connections
  location = /api/stream {
    proxy_pass http://127.0.0.1:4000;
    proxy_http_version 1.1;
    proxy_set_header Connection "";
    proxy_buffering off;
    proxy_read_timeout 1h;
  }
  location = /health { proxy_pass http://127.0.0.1:4000; }

  location / { try_files $uri /index.html; }
  location /assets/ { expires 1y; add_header Cache-Control "public, immutable"; }
}
server { listen 80; server_name galipark.example.com; return 301 https://$host$request_uri; }
```

**NOT TESTED**: this exact file was not run by the author. It follows the standard pattern; adjust paths.

### 4.6 Docker (optional)

There are **no Docker files** in the repo and Docker was not available on the author's machine, so nothing container-related is tested. If you prefer containers: a `node:22-alpine` image running `npm ci --omit=dev && npm start` in `server/`, plus a `postgres:17` container, plus nginx serving `web/dist`, is all that is needed.

## 5. Verify the deployment

```bash
curl https://galipark.example.com/health
# expected: {"status":"ok","database":"connected"}

curl https://galipark.example.com/api/time          # {"now":"...","demoMode":false}
curl https://galipark.example.com/api/areas         # list of areas (needs seed)
curl -i -H "X-Admin-Key: wrong" https://galipark.example.com/api/admin/check   # must be 401
```

Then open the site in a phone browser: Explore shows slots, `/scan` asks for camera permission, `/admin` accepts the admin key.

`/health` runs a real `SELECT 1`. If Postgres is down it answers **503** `{"status":"degraded","database":"unreachable"}`, check `DATABASE_URL` and that Postgres is running.

## 6. Security notes (read before going public)

- There is **no user login**. A phone/browser identifies itself with a random `X-Device-Id` it generates. This is fine for a demo and means anyone can make requests, so the rate limit and `ADMIN_KEY` matter. Real authentication is future work.
- `ADMIN_KEY` is sent in a header from the admin web page. Use HTTPS, rotate it if shared widely.
- With `DEMO_MODE=true` the endpoints under `/api/demo/*` are public. Turn it off after judging.
- Payments are **simulated** (UPI "I have paid" button). No money moves.
- The Google Maps API key committed in `app.json` (Android map) **must be restricted** in Google Cloud Console to the app's package name `com.figmentglobal.galipark` + SHA-1 fingerprint, and ideally rotated before the repo is public.
- Do not commit `server/.env`. It is git-ignored.
- Postgres should not be open to the internet. Only the API needs to reach it.

## 7. Backups and restore

```bash
pg_dump -Fc "$DATABASE_URL" > galipark-$(date +%F).dump          # daily cron
pg_restore --clean --if-exists -d "$DATABASE_URL" galipark-2026-12-19.dump
```

## 8. Monitoring and logs

- Health: `GET /health` returns 200 `{"status":"ok","database":"connected"}`. Point an uptime monitor at it. It returns 503 when the database cannot be reached, so a plain HTTP check is enough.
- Logs: stdout of the Node process (`journalctl -u galipark-api -f` or `pm2 logs`). Errors are JSON `{error:{code,message}}` to the client and a stack line in the log for unexpected 500s.
- Slot states are computed from the clock at read time. There is **no cron job or worker** to monitor.

## 9. Deploying an update / rollback

```bash
cd /srv/galipark && git pull
cd server && npm ci --omit=dev && sudo systemctl restart galipark-api
cd ../web && npm ci && VITE_PUBLIC_URL=... npm run build     # nginx serves the new files immediately
```

Rollback: `git checkout <previous-commit>` and repeat. Data is untouched by code rollbacks unless a schema change was applied.

## 10. Android app (for reference)

Built by the app developer with EAS: `npx eas-cli build -p android --profile preview` after replacing `https://REPLACE-WITH-API-DOMAIN` in `eas.json` with the real URL. The resulting APK is shared by link. The APK talks to `https://<domain>/api/...` only. It cannot be changed after build, a new API domain means a new APK. Local reminders are scheduled on the phone, there is no push server.

## 11. Known limits (so nobody is surprised)

- Photos suggested by local people wait in the database until the team approves them (Admin > Photo review), so the database grows by at most about 100 KB per photo; reject junk to keep it small.
- Browsers allow only 6 connections per site over HTTP/1.1, and each open tab keeps one for the live stream (hidden tabs release it). Serve the API over HTTP/2 (Render, Vercel, nginx with `http2` all do) and this never matters.
- Single API instance (see 4.4). Fine for hundreds of users, not designed for horizontal scaling yet. The live stream (`/api/stream`, Server-Sent Events) keeps its "something changed" nudges in that one process's memory; each open website holds one long connection (limit 1000). With more instances, screens on another instance fall back to their 30 s safety refresh.
- No migrations tooling, no automatic backups, no staging environment.
- QR code location check (is the user really at the slot?) is not built.
- Admin auth is one shared key.
