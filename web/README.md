# GaliPark web

The website version of GaliPark: same colours, same words and same slot rules as the mobile app, so judges can try it in a browser.
Plain JavaScript + React (no TypeScript). It talks to the Node API in `../server` (Postgres), so start that first.

## Run it

```bash
# 1. the API and database (see ../server/README.md)
cd server && npm run dev          # http://localhost:4000
# 2. the website
cd web
npm install
npm run dev        # http://localhost:5173  (also opens on your phone: use the Network URL it prints)
                   # /api is forwarded to the Node server by vite.config.js
npm run build      # production files in dist/
```

## Where things are

| Folder | What is inside |
|---|---|
| `src/pages/` | One file per screen (Explore, Book, Session, Map, Host, Impact, Demo ...) |
| `src/components/` | Reusable pieces: buttons, lane map (the seat-map bay picker), plate, pop-up sheets |
| `src/api/` | `client.js` (HTTP, device id, admin key), `index.js` (one function per endpoint), `mappers.js` (server JSON -> screen shape) |
| `src/store/AppStore.jsx` | Loads data from the API, refreshes it every 8 seconds, and wraps each server call in an action |
| `src/data/seed.js` | Only demo QR codes and sample vehicles. Areas, lanes and slots come from the database |
| `src/lib/status.js` | The rule that decides if a bay is free, occupied, frees soon, or time over |
| `src/styles/theme.css` | Colours (same as `src/theme.ts` in the mobile app) |
| `src/i18n.js` | English, Hindi, Marathi |

## Booking like a seat map

`/book` shows each lane as a row of bays (green = free, red = taken, blue = yours). Pick a bay, a vehicle and a time, then confirm.
A QR sticker holds `galipark://slot/GP-SIT-014`; on the web the same code opens `/slot/GP-SIT-014`.

## Demo

Profile > Demo tools: load sample vehicles, another driver parks, rush hour, skip 15 minutes. Demo QR codes are at `/demo/qr`.

## Admin portal

`/admin` (key = `ADMIN_KEY` in `server/.env`, `galipark-admin` locally). Add areas, lanes and slots by clicking the map for the location, verify / hide, pause or delete slots, and see the city overview.

## Who is who

There is no sign-in. The browser makes a random device id once and sends it with every call, so its vehicles and parking belong to it. The host screens act as the seeded host `demo-host-kulkarni`.

## QR scanning (`/scan`)

Three ways, so it works on every phone: live camera (`qr-scanner`), take or choose a photo of the QR, or type the code. Browsers only allow the live camera on `https` or `localhost`, so on a phone over `http://<ip>:5173` use `npm run dev:https` (self-signed certificate, accept the warning once) or the photo button. A scanned value may be `galipark://slot/GP-SIT-014`, a web link ending in `/slot/GP-SIT-014`, or the bare code.

Build option `VITE_PUBLIC_URL=https://your.domain` makes QR stickers hold a web link, so a normal phone camera opens the site.
