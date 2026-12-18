# Troubleshooting

Find the symptom, check the likely cause, apply the fix. Nothing here deletes data unless it says so.

## Phone app

| Symptom | Likely cause | Fix |
|---|---|---|
| Red banner "Cannot reach the GaliPark server" | Phone cannot reach the API | 1) On the phone's browser open `http://<mac-ip>:4000/health`. It must show `{"status":"ok"...}`. 2) If not: same Wi-Fi? Some office/guest Wi-Fi blocks device-to-device traffic, use your phone hotspot for the Mac or the Mac's own hotspot. 3) macOS Firewall: allow Node. 4) Mac IP changed: `ipconfig getifaddr en0`, update `.env`, restart Metro with `-c`. 5) API not running: `cd server && npm run dev`. |
| Works in debug, fails in the APK from EAS | APK built with the local `http://` IP, or the URL has a typo | Release builds need https. Set the real URL in `eas.json` (`preview`/`production`), rebuild. Check with `curl https://<domain>/health`. |
| Lists empty, no areas | API reachable but database not seeded | `cd server && npm run db:setup` |
| "That slot was just taken" when booking | Someone else booked it (or the demo "Another driver parks") | Normal, pick another bay. |
| Reminder does not fire | Notification permission off, or battery saver | Profile > Demo tools > Allow reminders; check system settings. Reminders are local, they need the phone, not the server. |
| Statuses jump ahead by minutes | Someone used "Skip ahead" in Demo tools. It moves the **server** clock for everybody | Demo tools > Reset the demo, or restart the API (the offset lives in memory). |
| Changed `.env`, nothing changed | Metro cached the old value | `npx expo start --dev-client -c` |
| Demo tools show an error | `DEMO_MODE=false` on that server | Intended for production. Set `DEMO_MODE=true` for a demo server. |

## Website

| Symptom | Likely cause | Fix |
|---|---|---|
| "Cannot reach the GaliPark server" page | API down, or the proxy is not forwarding `/api` | Dev: start the API. Hosted: check nginx `location /api/` and `curl https://<domain>/api/time`. Also see "429" below. |
| Scan page says camera blocked / needs https | Browsers block the camera on plain http (not localhost) | Use `https://`, or locally `npm run dev:https`. The "Take or choose a photo" button always works. |
| Camera permission was refused | Browser remembered "block" | Site settings in the browser > Camera > Allow, reload. |
| "No slot found with that code" | Code not in the database | Codes look like `GP-SIT-014`. Check `/admin` > Slots. |
| 404 when refreshing `/book/...` on the hosted site | No SPA fallback | nginx `location / { try_files $uri /index.html; }` |
| Page wider than the phone / content cut off | Old cached build | Hard reload. (A grid-overflow bug was fixed in the last release: `min-width:0` rules at the end of `web/src/styles/base.css`.) |
| Admin says wrong key | `X-Admin-Key` differs from `ADMIN_KEY` | Check `server/.env`, restart the API after editing. |
| Admin portal says the key is required but you have none | `ADMIN_KEY` set on the server | Use it. Empty `ADMIN_KEY` = open (local only). |
| Browser console CORS error (hosted, API on another domain) | `CORS_ORIGIN` missing the site | Add `https://your-site` to `CORS_ORIGIN`, restart the API. Not needed when `/api` is proxied on one domain. |

## API / database

| Symptom | Likely cause | Fix |
|---|---|---|
| API exits at start: "Cannot reach the database" | Postgres off or wrong `DATABASE_URL` | Mac: `brew services start postgresql@17`. Server: `systemctl status postgresql`. Test: `psql "$DATABASE_URL" -c "select 1"`. |
| 503 `DATABASE_NOT_READY` | `DATABASE_URL` empty | Set it in `server/.env`, restart. |
| `relation "slots" does not exist` | Tables not created | `npm run db:schema && npm run db:seed` |
| `/health` returns 503 degraded | DB went away while running | Restore Postgres; the API reconnects by itself on the next request. |
| 429 `RATE_LIMITED` | Too many requests from one IP (a whole venue behind one Wi-Fi, or a proxy hiding real IPs) | Behind nginx set `TRUST_PROXY=1`. Raise `RATE_LIMIT_PER_MIN`. Restart. |
| 401 `ADMIN_KEY_REQUIRED` | Missing/wrong admin key | Send `X-Admin-Key`. |
| 400 `DEVICE_ID_REQUIRED` | Request without `X-Device-Id` (e.g. a hand-made curl) | Add `-H 'X-Device-Id: test-device-0001'` (8-64 chars, letters, digits, `_`, `-`). |
| 409 `SLOT_NOT_FREE` | The slot is occupied | Expected. |
| 409 `VEHICLE_PARKED` | The vehicle already has an active parking | End that session first. |
| 400 `PLATE_INVALID` | Not an Indian number plate format | e.g. `MH31AB1234`. |
| Tests fail with 409 / "occupied" | Demo sessions or old test runs hold the slots the tests use | `cd server && npm run db:demo` then `npm test`. |
| All lanes look empty/full in the demo | Fake drivers are relative to when `db:demo` last ran | `npm run db:demo` right before presenting. |

## Hosting

| Symptom | Fix |
|---|---|
| Site loads, API calls 502 | Node is not running or not on port 4000: `systemctl status galipark-api`, `journalctl -u galipark-api -n 100`. |
| Everyone gets rate limited | `TRUST_PROXY=1` missing. |
| After a redeploy the demo clock is normal again | Expected, the offset lives in API memory. |
| Need to wipe test data in a hosted DB | Ask the developer: only specific tables/rows. **Do not** run `db:reset` on production, it drops everything. |

## Quick commands

```bash
curl -s localhost:4000/health
curl -s localhost:4000/api/areas | head -c 300
curl -s -H 'X-Device-Id: test-device-0001' localhost:4000/api/sessions
lsof -i :4000                  # what is using the API port
psql galipark -c "select status, count(*) from sessions group by 1;"
```
