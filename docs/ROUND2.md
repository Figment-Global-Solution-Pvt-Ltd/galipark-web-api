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
| **"Still free?" taps** | web booking page, app slot screen | One tap: **Yes, still free** or **No, it is taken**. "Taken" marks the slot busy for 30 minutes. "Still free" confirms it, and cancels an older "occupied" report (the newest word from the street wins). It is ignored if someone has a running booking there, and the same phone can only count once per 5 minutes. |
| **"Probably free"** | web and app, every free slot | A free slot is **Confirmed** only if someone parked there, left, or tapped "still free" in the last 45 minutes. Otherwise it shows a dashed **Probably free** instead of a confident "Free". This is the honest middle state: still bookable, but nobody has checked lately. |
| **Photos from local people** | web booking page; review in Admin > Photo review | Anyone can send a photo of a lane. It stays **hidden** until the team approves it. Limits: 3 waiting photos per phone per day, 10 waiting per lane, real JPEG/PNG/WebP only, 400 KB. Admin sees each photo, then Approve or Reject (rejecting deletes it). Not in the app yet (needs an image-picker library, so a native rebuild). |
| **Shopkeeper "Lane full" button** | web `/keeper` (Profile > Shopkeeper), PINs in Admin > Keepers | Cars parked in a lane without the app are invisible to us, so a lane can look free when it is full. The shopkeeper or watchman gets a 6-digit PIN for their lane, opens `/keeper`, and taps **Lane is FULL** (30 min to 4 h) or **Space available again**. Drivers see "Lane full, marked full by Raju, tea stall until 5:38 PM" in three languages, in the app too, and booking a bay there is refused. It lapses by itself, so a forgotten button never blocks a lane all day. Bays with a running booking keep showing that booking. |
| Blocked status everywhere | web and app | Shown as "Blocked, paused" in three languages. |

## Deploying this round

- **Database change:** run `npm run db:schema` on the live database (adds `lane_surveys`, `lane_photos`, `lane_holds` and a PIN column on `lanes`, widens the `reports.reason` list with `free`, and adds `status` and `submitted_by` to `lane_photos`; safe to repeat). Without it, "Yes, still free" and photo suggestions fail with a database error. Then deploy the server code and the website.
- The API must be redeployed for `/api/city/impact` and the blocked status. The old website and app ignore the new `blocked` status safely only after they are updated too, so deploy all three.
- The Android app needs a rebuild (new permissions in `app.json`, freshness labels).
- **Live stream behind a proxy:** nginx must not buffer `/api/stream`. The server sends `X-Accel-Buffering: no`, which nginx respects; with a custom config add `proxy_buffering off; proxy_read_timeout 1h;` to the `/api/` block. Render and Vercel pass it through.

## Be honest about

- **Community taps are not verified.** Anyone can tap "still free" from anywhere (no GPS check, no sign-in). Safeguards: a booking always wins over a tap, one count per phone per 5 minutes, "taken" only lasts 30 minutes, and two different phones reporting "blocked" pause a slot. A motivated person with many phones could still mislead one slot for a while. For a real pilot add a nearby-only check and a trust score.
- **The keeper PIN is a shared secret.** One PIN per lane, shown once to the admin (only a hash is stored) and sent to the shopkeeper by WhatsApp. Anyone who learns it can mark that lane full. Wrong guesses lock a phone for 15 minutes after 5 tries (counted in server memory). Give a new PIN if it leaks: the old one stops working. Keepers are not verified people yet: choose them yourselves, in person.
- **Photos need a human to approve them.** Someone on the team must open Admin > Photo review. Reject faces, number plates and wrong places.

- **Kerb metres freed** is an estimate from vehicle sizes, not a measurement on the road. Say so.
- The impact page counts everything in the database. If the demo data (`npm run db:demo`) is loaded, those fake drivers are counted too. Use a clean database for real pilot numbers.
- **The app is not push-live.** React Native has no built-in EventSource, so the app refreshes every 8 s (and when it comes to the front). The website is the push-live one. The stream nudges are held in one server's memory: with several API instances a screen on another instance catches up with its slower 30 s safety refresh.
- Google Street View and Navigate open in Google Maps (no API key). The lane photo is a free Esri satellite tile, not a street-level photo.
- Published Nagpur congestion figures (Sitabuldi illegal parking cases, congestion loss, etc.) were seen in another team's write-up. **Verify each against its original source before using it in our pitch.**

## Next candidates (not built)

The actual field survey of 10-20 real lanes (the tool is built, the walking is not done); a keeper screen inside the app (today only on the website); photo suggestions in the app; a nearby-only check for community taps; a before/after kerb count entry form for the pilot; Hindi and Marathi for all newer web screens.

## Round 2 twist (PS 01, P5): "The lane is an unofficial stand for 12 autos. Their drivers say the space is theirs."

**Our answer: the autos are neither thrown out nor made owners. The lane is shared, and the share moves with the autos.**

| Part | What it does | Where |
|---|---|---|
| Written arrangement | Public lane, not ownership. Autos get at most N bays, at least 1 bay always stays public. Saved only if 2 of every 3 drivers agreed. Refused on a lane with a no-parking sign. | Admin > Auto stand |
| The space breathes | Bays are held for the autos that are there, plus 1 spare. When autos leave on rides, bays open to drivers. | `server/src/lib/standShare.js` |
| Safe for the autos by default | An auto nobody marks is counted as here. An "Away" mark lapses after 90 minutes. | same |
| Busy hours | Autos hold their full share. A driver on a lent bay must leave before busy hours start. | same |
| Stand page | Big numbered buttons: tap when leaving or returning. Lane PIN. English, Hindi, Marathi. | web `/stand`, app stand screen |
| Passengers for the autos | A parked driver taps "Call an auto"; an auto driver takes the request. The fare is paid directly to the driver. | parking screen, `/stand` |
| Driver side | Yellow "Kept for autos" bays cannot be booked; a stay on the lane has a limit. | web and app |

### Show it in 2 minutes
1. `npm run db:demo` just before (3 of 12 autos "here"; the away marks lapse after 90 minutes). Demo stand: Sitabuldi, Lane 10, PIN `246810` (demo only; give a new one in Admin > Keepers for a real lane).
2. Phone A opens `/stand`: 2 bays for autos, 2 open, 2 parked. Tap autos back and away and watch the bays move.
3. Phone B books bay 45 (up to 60 minutes), then taps **Call an auto**.
4. Phone A taps **Take this ride**. Phone B shows the auto number.
5. Admin > Auto stand: set "agreed" to 5 and save. It is refused.

**Do not present between 8:00-10:30 or 17:30-20:30 without changing the busy hours** (Admin > Auto stand): in those hours the autos hold their full share by design.

### Say honestly
- The demo stand is made up. No auto driver has been asked yet.
- The arrangement is not a legal right and not an official stand. Ask the traffic police / NMC before a pilot.
- "Autos per bay" (3 in the demo) must be measured on the lane.
- The stand depends on drivers or a stand captain tapping. If nobody taps, the autos simply keep their full share.
- The PIN is shared by the whole stand, so one driver can mark another auto. Nothing checks that an auto is physically there.
- The app has the stand screen (home banner or Profile) and "Call an auto" too. Tried on an Android emulator, not on a real phone. Admin is website only.

### Deploy
Run `npm run db:schema` on the live database (adds `lane_stands`, `stand_autos`, `ride_requests`), deploy server and website, rebuild the APK. **The new server needs these tables: without them the slot list fails.** For the demo on the live site, save the arrangement in Admin > Auto stand instead of running `db:demo` there.
