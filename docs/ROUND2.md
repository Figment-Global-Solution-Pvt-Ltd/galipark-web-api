# Round 2: what was added and why

Round 2 closes gaps found by studying another entry for the same problem statement (an advisory side-lane map with trust rules, QR poster printing and an NMC console). Our core stays different: a real booking with a live countdown, a native Android app, and an admin portal that writes data.

## Added

| Feature | Where | Notes |
|---|---|---|
| **Auto-pause for blocked lanes** | `server/src/lib/quarantine.js`, `services/slots.js` | 2 different devices reporting "blocked" or "wrong sign" within 30 minutes pause the slot for 2 hours (status `blocked`). One device repeating itself does not count. Settings in `config.js` (`quarantine*`). No database change. |
| **Measured impact** | `GET /api/city/impact` (admin key), web page `/impact` | Real numbers from parking sessions of the last 30 days: parkings, drivers, average stay, vehicle-hours off the main road, kerb metres freed (estimate: car 5 m, bike 1.8 m), busiest hour, hourly chart. |
| **Stronger map (web)** | `web/src/pages/MapPage.jsx` | Street / Satellite layers, "Near me" with walking radius 250 m / 650 m / 1 km, nearest free lanes strip, popup with a satellite photo of the lane, Navigate and Street View links, walking time. |
| **Stronger map (app)** | `src/app/(tabs)/map.tsx` | Satellite toggle, "Near me", lane photo, Navigate and Street View, distance and walk time. Needs a **new build** (location permission added in `app.json`). |
| **QR poster studio** | web `/posters` (Profile > QR poster studio) | Print-ready pole board (A3), counter standee (A5) and bay sticker in English, Hindi and Marathi. |
| **Field survey tool** | web Admin > Field survey, `docs/FIELD_SURVEY.md` | Walk a real lane, take photos (stored in the database), fix the GPS pin and fill a checklist. Lanes then show "Field verified" with photos on the map, booking page and app. **Needs `npm run db:schema` on the live database** (2 new tables). |
| **Live updates** | web (push), app (refresh every 8 s) | The server pushes a "something changed" nudge (Server-Sent Events, `GET /api/stream`) the moment anyone parks, leaves or reports. Open web screens reload within about 0.3 s. A green pulsing **Live** badge shows the stream is connected; if it drops, the screen falls back to refreshing every 8 s. |
| **"Updated 5 min ago"** | web and app, every slot | Each slot shows when anyone last parked, left or reported there (`updatedAt`), or "No reports yet". |
| **Live lanes page** | web `/live` (no sign-in) | Anyone can open it: free bays now, free bays by area with bars, and a feed of "A car parked / left · lane, area · 2 min ago". Vehicle numbers are never shown. Data: `GET /api/live`. |
| Blocked status everywhere | web and app | Shown as "Blocked, paused" in three languages. |

## Deploying this round

- **One small database change:** run `npm run db:schema` on the live database (adds `lane_surveys` and `lane_photos`, safe to repeat). Then deploy the server code and the website.
- The API must be redeployed for `/api/city/impact` and the blocked status. The old website and app ignore the new `blocked` status safely only after they are updated too, so deploy all three.
- The Android app needs a rebuild (new permissions in `app.json`, freshness labels).
- **Live stream behind a proxy:** nginx must not buffer `/api/stream`. The server sends `X-Accel-Buffering: no`, which nginx respects; with a custom config add `proxy_buffering off; proxy_read_timeout 1h;` to the `/api/` block. Render and Vercel pass it through.

## Be honest about

- **Kerb metres freed** is an estimate from vehicle sizes, not a measurement on the road. Say so.
- The impact page counts everything in the database. If the demo data (`npm run db:demo`) is loaded, those fake drivers are counted too. Use a clean database for real pilot numbers.
- **The app is not push-live.** React Native has no built-in EventSource, so the app refreshes every 8 s (and when it comes to the front). The website is the push-live one. The stream nudges are held in one server's memory: with several API instances a screen on another instance catches up with its slower 30 s safety refresh.
- Google Street View and Navigate open in Google Maps (no API key). The lane photo is a free Esri satellite tile, not a street-level photo.
- Published Nagpur congestion figures (Sitabuldi illegal parking cases, congestion loss, etc.) were seen in another team's write-up. **Verify each against its original source before using it in our pitch.**

## Next candidates (not built)

The actual field survey of 10-20 real lanes (the tool is built, the walking is not done); a shopkeeper or watchman "lane full" button; a before/after kerb count entry form for the pilot; Hindi and Marathi for all newer web screens.
