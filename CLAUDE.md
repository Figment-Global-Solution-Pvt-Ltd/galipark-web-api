# GaliPark: project context for Claude (and for new teammates)

> **If you are a Claude session opening this repo for the first time: read this whole file before touching code.**
> It was written because the person who built most of this with Claude had a long chat history that you do not have.
> Everything you need to understand *what this is, why it exists, what is done, what is risky and how to work here* is below.
> Detailed technical docs are in `docs/` (listed in section 14). When this file and the code disagree, the code wins, then tell the user.

Last updated: 24 Dec 2026 (end of the Round-2 "community" work).

> ## ⚠️ This file contains LIVE CREDENTIALS (section 9a)
> The team decided to keep them here so every developer gets them with `git pull`.
> That is only safe while this repo is **PRIVATE**. Rules:
> 1. **Never push this repo (or this file) to a public repo**, including the personal remote `suraj-getme/galipark-web-app-api-code`. Do not add or push to that remote while this file has credentials.
> 2. **Never paste keys into issues, PR descriptions, chat tools, screenshots, or the hackathon submission form.**
> 3. If the repo is ever made public, forked outside the org, or a laptop is lost: **rotate every key in 9a first**, then change visibility. Deleting the file later does **not** remove keys from git history.
> 4. Claude sessions: do not echo these values into summaries, commit messages, logs or generated docs.

---

## 1. What this project is, in plain words

**GaliPark** helps drivers in **Nagpur, India** find and use **parking in the side lanes (galis)** behind busy market roads, instead of parking illegally on the main road and jamming traffic.

The user flow (this is the pitch, keep it simple):

1. A driver sees free lane slots on a **map or list**, or **scans the QR** stuck at a bay.
2. They pick a **saved vehicle** and a **duration**.
3. The bay shows **occupied for everyone** (with the number plate masked), a countdown runs, a **reminder** fires before time is up.
4. They tap **"I've left"** and the bay is free again.

Two kinds of bays:

- **Public lane bays**: free of charge.
- **Private (host) bays**: a home or shop owner lists their own space and charges a fee. **Payments are simulated** (a UPI-style screen, no real money moves). Never claim real payments.

Everything is for a **hackathon** (see section 2), so the code is an **MVP / pilot-ready prototype**, not a finished city product. Be honest about that in any text you write for judges.

## 2. Why it exists: the hackathon

- Event: **Junction 2027** hackathon (submission hub on polyground.app). Our team: **NextGen-Hacker**.
- **Problem statement 1: "Hidden Parking in Nagpur's Side Lanes."**
- **Round 1** deadline was 19 Dec 2026, 5 PM. We submitted and ranked **#8; the top 10 advance**.
- **Round 2 continues from this same code base.** The Round-2 problem statement and venue were **not announced** as of 24 Dec 2026. Do not assume them. Build general strength, not a guess.
- Strategy the user stated: **we are #8 and the rank-1 team is also on the same problem statement**, so we want to beat them in Round 2 by closing gaps, **without copying their idea** (ours is strong on its own). See section 11 for what we learned about them.
- 4 teammates will work on this repo. Pushes go through the user's GitHub accounts (see section 13).

## 3. How the user likes to work (follow this)

- The user is a founder/developer who gives **short, goal-level requests** ("build the shopkeeper lane full button"). Make sensible decisions yourself; ask only when a choice is truly theirs.
- **Plain, honest, non-hyped replies.** Say clearly what was built, what was tested and **what was not** (for example, the mobile app has never been run on a device by Claude; only type-checked).
- **Never push to GitHub.** Claude has no credentials. Prepare branches and commits, then give the user the exact push command. Credentials live **only** in `CLAUDE.md` section 9a (the user's explicit choice for this private repo); do not copy them anywhere else in the repo, and do not commit `.env` files.
- **Never invent data.** No made-up statistics, no fake "field verified" lanes, no fabricated impact numbers. Anything simulated must be labelled "Sample" or "Demo".
- Replies: lead with the result, then limits, then next step. Offer 2-3 concrete next options.
- Text for submission forms (Description, "Explain in short", "Additional notes") has been drafted in past chats: it must stay accurate to this file.

## 4. Repository layout

```
CLAUDE.md          this file
README.md          short overview + quick start
docs/              DEVOPS, LOCAL_DEV, ARCHITECTURE, TROUBLESHOOTING, ROUND2, FIELD_SURVEY
server/            REST API (Node 22, Express 5, zod 4, pg, ESM) + db/ (schema, seed, demo, cli)
web/               Website (React 19 + Vite 8, plain JS/JSX): driver site + admin portal + keeper page
app/               Mobile app (Expo SDK 58, React Native, TypeScript, Expo Router)
```

Note: on the original author's Mac the app lives at the *root* of a different folder (`~/Downloads/galipark`), and this repo is a publishing copy where the app sits under `app/`. In this repo, treat `app/` as the app root.

### Server (`server/src`)
- `app.js` (middleware, rate limit, photo body parsers, change nudges), `index.js` (boot), `config.js` (all rules and env), `db.js`, `errors.js`, `schemas.js` (zod request schemas).
- `routes/` thin HTTP; `services/` business rules; `repositories/` **the only place with SQL**; `services/dto.js` response shapes; `lib/` pure rules (`slotState.js`, `quarantine.js`, `events.js`, `fee.js`, `plate.js`, `rules.js`).
- `middleware/` `deviceId.js` (anonymous identity), `adminAuth.js` (admin key), `validate.js`, `errorHandler.js`.
- `test/` uses an in-memory fake (`fakes.js`) for service tests, plus real-database tests.

### Web (`web/src`)
- `pages/` Explore (home), MapPage, Book, Scan (QR camera), Session, Summary, MyParking, Vehicles, Profile, Host/HostAdd/HostQr, Admin, Impact, LiveCity, Keeper, Posters, Demo/DemoQr.
- `components/` shared UI and feature pieces: `ui.jsx` (Button, Chip, Segmented, StatusPill, LiveBadge, Fresh...), `SlotRow`, `ConfirmFree`, `SuggestPhoto`, `LaneSurvey`, `SurveyTab`, `PhotoReview`, `KeepersTab`, `LaneMap`, ...
- `store/AppStore.jsx` is the **one** state holder (loads from the API, live stream + polling fallback, server clock). Pages call actions, never HTTP directly.
- `api/client.js` (the only HTTP code), `api/index.js` (endpoint functions), `api/mappers.js`.
- `lib/status.js` mirrors the server status rule for the clock ticking between refreshes. `i18n.js` holds **English, Hindi, Marathi**.

### App (`app/src`)
- `app/` Expo Router screens: `(tabs)` index (list), map, scan, parking, profile; `slot/[id]`, `book/`, `session/`, `summary/`, `report/`, `owner/` (host), `onboarding`, `vehicles`, `impact`, `demo`.
- `store/AppStore.tsx` API-backed state (AsyncStorage only for local flags), `api/`, `lib/status.ts`, `lib/geo.ts`, `i18n.ts`, `theme.ts`, `types.ts`.

## 5. Run it locally

Needs Node 22, Postgres 15+.

```bash
createdb galipark
cd server && cp .env.example .env && npm install && npm run db:setup && npm run dev   # API on :4000
cd web && npm install && npm run dev                                                    # site on :5173
```

- DB commands (in `server/`): `db:schema` (tables, safe to repeat), `db:seed` (areas, lanes, slots), `db:demo` (demo drivers and sessions), `db:reset` (drops everything, local only), `db:setup` (schema+seed+demo).
- **Tests:** `cd server && npm run db:demo && npm test`. **Run `db:demo` first**: some tests read the database and depend on fresh demo data (stale demo data caused false failures before). Expected: all pass (43 at last count).
- **Web build check:** `cd web && npx vite build`.
- Web talks to the API at `VITE_API_URL` (empty in dev = same origin through the Vite proxy). Production value is in `web/.env.production`.
- Admin portal locally: open `/admin`, key = `ADMIN_KEY` from `server/.env` (local default `galipark-admin`).
- **App:** `cd app && npm install && npx expo run:android` then `npx expo start --dev-client`. By default the app uses the **hosted** API (see section 9). To use your laptop: set `EXPO_PUBLIC_API_URL` in `app/.env` (copy from `.env.example`).
- Type-check app: `cd app && npx tsc --noEmit`. Lint: `npx expo lint` (there are ~17 **pre-existing** lint errors in older files; do not "fix" them unprompted, and do not add new ones).

### Tooling gotchas (learned the hard way)
- **Expo changes every SDK.** Before writing any Expo/React Native code, follow `app/AGENTS.md`: check the `expo` major version in `app/package.json`, read the matching docs at `https://docs.expo.dev/versions/v<major>.0.0/`, use `npx expo install <pkg>` (never plain `npm install` for Expo packages). Native modules (for example an image picker) **need a new development build / APK**, not just a reload.
- If `npx tsc` or `npx eslint` misbehave (empty `node_modules/.bin`), use `node node_modules/typescript/bin/tsc --noEmit` and `node node_modules/eslint/bin/eslint.js <files>`, or run `npm install` again.
- macOS `sed -i` needs `-i ''`; multi-line `sed` fails. Use a small Python script for multi-line edits.
- Vite refuses a second dev server in the same folder ("another Vite process"): reuse the running one.
- Browsers allow only 6 connections per host over HTTP/1.1; each open tab keeps one live stream open. Over HTTP/2 (all hosting) this does not matter. When testing with several tabs/puppeteer pages locally, close pages or use fresh browser contexts, and avoid `networkidle` waits (the stream never idles).
- Puppeteer tests should set the viewport to the real width; `isMobile` widens `window.innerWidth` and hides overflow bugs. Check 320, 360, 390, 430 and 768 px.

## 6. Architecture in short (read `docs/ARCHITECTURE.md` for more)

### Identity: no sign-in
- Each phone/browser creates a random **device id** once and sends it as `X-Device-Id`. Vehicles, sessions, host slots, reports belong to it.
- **Admin** = shared key in `X-Admin-Key` (env `ADMIN_KEY`). One shared key, not accounts. Keeper = a 6-digit per-lane PIN (section 7).
- Storage on the phone: app uses AsyncStorage (`galipark.v2`: language, onboarding, reminder flags, notification ids; `galipark.deviceId` separately). Web uses localStorage (device id, language, alerted flags); the admin key goes in **sessionStorage**. Vehicles, sessions and reports live on the **server in Postgres**.

### Slot status is computed from the clock, never stored (no background jobs)
`server/src/lib/slotState.js` is **the** rule; `web/src/lib/status.js` and `app/src/lib/status.ts` mirror it so counters tick between refreshes. Keep all three in sync when changing it.

| Status | Meaning |
|---|---|
| free | nobody parked |
| occupied | a session is running, time left |
| soon | time ended less than 10 min ago ("frees soon", grace) |
| over | grace is over, driver has not tapped "I've left" (overstay) |
| blocked | 2 different devices reported "blocked"/"wrong sign" within 30 min: paused 120 min (auto-quarantine) |
| full | a shopkeeper marked the whole lane full (lane-level hold) |
| reported | a driver reported "occupied but looks free": busy 30 min |
| paused | the host or admin paused it |
| stand | held for the autos of a shared auto stand (Twist P5, `lib/standShare.js`, `docs/ROUND2.md`) |

Priority: paused > running session > blocked > full > stand > reported > free. Rule numbers are in `server/src/config.js` (`rules`).

**Extra, on free slots:** `confidence` is `confirmed` if someone parked/left/tapped "still free" in the last 45 min (`freshMin`), else `unconfirmed`, shown as **"Probably free"**. `updatedAt` = last time anything happened on the slot; `confirmedAt` = last time we KNEW it was free.

### One booking per slot and per vehicle
Enforced by unique partial indexes in Postgres, so two people scanning the same QR at the same instant cannot both win (`409 SLOT_NOT_FREE`). Booking a lane marked full gives `409 LANE_FULL`.

### Live updates
- The server nudges open web pages through **Server-Sent Events**: `GET /api/stream`. After **any successful non-GET request** a middleware calls `publishChange()` (`lib/events.js`, 250 ms merge), and pages reload `/api/slots`. Web: green "Live" badge; safety poll every 30 s while connected, every 8 s if the stream drops; the stream closes in hidden tabs.
- **The mobile app does not use the stream** (React Native has no EventSource): it refreshes every 8 s and when it comes to the foreground.
- The stream and the wrong-PIN counter live in **one server process's memory**. With several API instances, pages on other instances catch up via the safety poll. Fine for the pilot.

### The API surface (all under `/api`; errors are `{ "error": { code, message } }`)
- Public: `GET /time`, `/areas`, `/lanes`, `/slots`, `/slots/:code`, `POST /slots/:code/reports` (`occupied`, `free`, `blocked`, `sign`, `overstay`, `other`), `GET /lanes/:id/survey`, `GET /photos/:id` (approved only), `POST /lanes/:id/photos/suggest`, `GET /live`, `GET /stream`.
- Device-scoped: `/vehicles` (max 4 per device, normalised Indian plates), `/sessions` (start, extend, end, pay), `/host/*` (list own private slots, dashboard).
- Keeper (PIN): `POST /keeper/lanes/:id/full`, `POST /keeper/lanes/:id/open`.
- Admin key: `/admin/*` (places, slots, survey save, photos, photo review queue, keeper PINs), `/city/overview`, `/city/impact`.
- Demo (only when `DEMO_MODE=true`): `/demo/other-parks`, `other-leaves`, `rush-hour`, `skip-time`, `reset`. **Live production runs `DEMO_MODE=false`.**
- `/health` (outside `/api`) pings the DB, 503 when it is down.

### Database tables (`server/db/schema.sql`, idempotent, safe to re-run)
`areas`, `lanes` (+ `keeper_pin_hash`), `slots`, `vehicles`, `sessions`, `reports` (reason list includes `free`), `lane_surveys`, `lane_photos` (bytea; `status` approved|pending, `submitted_by`), `lane_holds`.
**Every release that adds tables or columns requires `npm run db:schema` on the live database.** Forgetting it makes the new features fail with database errors.

## 7. Feature inventory (what exists)

### Round 1 (submitted)
Slot list + map, QR scan booking, saved vehicles, duration, countdown timer, reminders (app: local notifications; web: browser notifications while open), "I've left", extend, host listings with simulated payment, host dashboard, report a problem, admin portal (add places, verify/pause/delete slots), city overview with overstays (plates masked), demo tools, English/Hindi/Marathi, QR scanning on web with camera and photo fallback, mobile-friendly layouts.

### Round 2 (added after ranking #8; details in `docs/ROUND2.md`)
- **Stronger map** (web + app): Street/Satellite, "Near me" with distance and walk time, nearest free lanes, Navigate and Street View links (no API keys), lane photo (Esri satellite tile or a real survey photo).
- **Auto-quarantine:** 2 different devices reporting blocked/wrong sign pause a slot for 2 h, releasing automatically.
- **Impact page** (`/impact`, admin key): real aggregates from sessions of the last 30 days (sessions, drivers, average stay, vehicle-hours, kerb metres freed (an **estimate**: car 5.0 m, bike 1.8 m), peak hour IST, hourly chart). The older before/after table on that page is **sample data** and is labelled so.
- **QR poster studio** (`/posters`): print-ready A3 pole board, A5 standee, bay sticker in EN/HI/MR.
- **Field survey tool** (Admin > Field survey + `docs/FIELD_SURVEY.md`): walk a real lane, photos (stored in the DB, shrunk in the browser), GPS fix of the lane pin, checklist (width, light, fits car/bike, no-parking sign...). Lanes then show "Field verified" with photos. **The tool is built; the real walking of 10-20 lanes has NOT been done.**
- **Live updates + freshness** (web push, app polling), **public Live lanes page** (`/live`, no sign-in, anonymised feed).
- **Community:** "Is it really free?" taps (**Yes, still free** / **No, it is taken**) on web and app; **"Probably free"** state; **photos suggested by local people** held in a review queue (Admin > Photo review) until approved (web only).
- **Shopkeeper "Lane full" button** (`/keeper` on web; PINs from Admin > Keepers): the shopkeeper marks a whole lane full for 30 min to 4 h to cover cars parked without the app. Drivers see "Lane full" (web + app) and booking there is refused. It lapses on its own. The keeper screen is **web only**.

## 8. Product and honesty rules (do not break these)

- Payments are **simulated**. The kerb-metres figure is an **estimate**. Community taps are **unverified** (no GPS check, no sign-in) and can be gamed by someone with many phones: this is documented, and the fix for a real pilot is a nearby-only check plus a trust score.
- Number plates are **masked** for other drivers and in the city view.
- Do not put **competitor or news statistics** (for example Nagpur congestion figures) into the app or pitch unless verified from the **original source**.
- A lane with a **no-parking sign** must never be listed (the survey API refuses to mark such a lane as fitting vehicles).
- Public lane bays are always free of charge. Private bays set their own price.
- Demo/sample content must be labelled. The live database currently still contains seeded demo lanes that nobody has surveyed; the team should survey, then pause or remove the demo lanes before a real pilot.
- User-facing strings go through `i18n.js` / `i18n.ts` in **all three languages** (en, hi, mr). Some older Round-2 web screens (admin, impact, posters, survey tab) are English only; Admin screens being English-only is acceptable, driver screens are not.

## 9. Deployment, URLs, secrets

| Thing | Where |
|---|---|
| API | Render: `https://galipark-api.onrender.com` (free tier **sleeps**: first request after idle is slow) |
| Website | Vercel: `https://galipark-web-api.vercel.app` (static build of `web/`; the API address comes from `web/.env.production`; project settings were done by the DevOps engineer) |
| Database | Postgres hosted by the DevOps engineer, `DATABASE_URL` env on Render |
| Company repo | `https://github.com/Figment-Global-Solution-Pvt-Ltd/galipark-web-api` (remote `origin`) |
| Personal public repo | `https://github.com/suraj-getme/galipark-web-app-api-code` (remote `personal`, if added) |

- Vercel and Render deploy from **`main`** of the company repo. Work lands on feature branches (current: `New-features-dec2026`); **merging to `main` is what triggers a deploy.**
- The live API's CORS allows the Vercel origin. If the site URL changes, update `CORS_ORIGIN` on Render.
- The app's `src/api/client.ts` `apiBase()` returns `EXPO_PUBLIC_API_URL` if set, otherwise the hosted API (in dev and release builds alike).
- Server env (see `server/.env.example`): `PORT`, `CORS_ORIGIN`, `DATABASE_URL`, `ADMIN_KEY`, `AUTO_VERIFY_HOST_SLOTS`, `DEMO_MODE`, `TRUST_PROXY`, `RATE_LIMIT_PER_MIN`.
- **Secrets policy:** credentials are kept in **one place only: section 9a of this file** (private repo, team decision). `.env` files stay git-ignored. Do not duplicate keys into code, other docs, or `app/app.json` (the committed `app.json` keeps the `YOUR_GOOGLE_MAPS_API_KEY` placeholder; see 9a for how to use the real key locally).
- **Release checklist for any change that touches the database:** (1) merge to `main`, (2) run `npm run db:schema` against the live database, (3) redeploy server + website (usually automatic), (4) rebuild the Android APK if `app/` changed.
- Android release APK: `./gradlew assembleRelease` inside the generated `android/` folder (that folder is generated by Expo/CNG and is **not** in this repo), then shared by Google Drive link for the hackathon.
- The app needs a **rebuild** after adding location permissions, any native module, or `app.json` changes.

### 9a. Credentials (private repo only)

| Credential | Value | Used for |
|---|---|---|
| **Google Maps API key (Android)** | `AIzaSyAfbAvgV4Nw9wWJs_EgYk4ovFme_SP_4XU` | The app's map. Goes in `app/app.json` at **two places**: `android.config.googleMaps.apiKey` and the `expo-maps` plugin's `androidGoogleMapsApiKey`. Search the file for `YOUR_GOOGLE_MAPS_API_KEY`. |
| **Admin key, local dev** | `galipark-admin` | `ADMIN_KEY` in your own `server/.env` (copy `.env.example`). Laptop use only. |
| **Admin key, LIVE** | `<<FILL IN: the value set on Render by the DevOps engineer>>` | Admin portal on `https://galipark-web-api.vercel.app/admin` and the city/impact view. **Claude does not know this value.** The repo owner should replace this placeholder, then commit. |
| **Live DATABASE_URL** | `<<FILL IN if the team needs direct DB access; otherwise keep it with DevOps only>>` | Needed only to run `npm run db:schema` against the live database. Prefer asking DevOps to run it. |
| Render / Vercel / GitHub logins | not stored here | Ask the repo owner or DevOps. Never put account passwords in git. |

**Using the Google Maps key locally (without committing it):**
1. In `app/app.json` replace both `YOUR_GOOGLE_MAPS_API_KEY` values with the key above.
2. Run `git update-index --skip-worktree app/app.json` once, so git ignores your local change and the key cannot be committed by accident. (Undo with `--no-skip-worktree` if you really need to edit `app.json` for something else.)
3. Rebuild the app (`npx expo run:android`). A new key or `app.json` change needs a rebuild.

**Hardening that costs nothing (recommended, owner does it in Google Cloud Console):** restrict the Maps key to the Android package name and signing SHA-1 of the app and to the Maps SDK for Android only, and set a billing budget alert. A restricted key is far less dangerous if it ever leaks.

**Rotation:** Maps key = create a new key in Google Cloud Console, update this table and `app.json`, rebuild the APK, delete the old key. Admin key = change `ADMIN_KEY` on Render and redeploy, then update this table.

## 10. Current state at handoff (24 Dec 2026)

- Branch `New-features-dec2026` holds all Round-2 work (map, quarantine, impact, posters, field survey, live updates, community, keeper). It was pushed to the company repo; **merge to `main` and run `npm run db:schema` on the live DB to ship it.**
- Server tests pass (43). Web builds. App type-checks.
- **Verified by actually running:** server (tests + HTTP checks against a real Postgres), website (headless Chrome at phone widths: map, survey upload, live page, still-free taps, photo review, keeper flow via API plus screen render, no horizontal overflow at 320-768 px).
- **NOT verified:** the mobile app has **never been run on a device or emulator by Claude** (only type-checked); real phone camera/GPS on the live site; the new code on the live Render/Vercel deployment; real-device location permission flow.
- Open decision for the team: the Round-2 problem statement is unknown. Keep features general.

## 11. Competitor intelligence (rank-1 team: "SideLane Nagpur")

Read-only analysis of their public repo. Do **not** copy their code; take ideas only.
- Stack: FastAPI + React PWA + PostGIS. Strong on: occupancy engine with time-decay (20-min half-life) and an honest "Uncertain" state, trust weights and an auto-quarantine circuit breaker, shopkeeper "Overflow Brake" and watchman digital passes, NMC GIS console, QR poster studio, 3 languages, street-view photos, rollout docs.
- Their weaknesses: **no real booking**, desk-screened lane data, simulated impact numbers, a WebSocket that only echoes, in-memory store, live in demo mode.
- Our edge: real booking with per-bay occupancy, real database, honest labelling, measured impact from real sessions, community confirmation, field-survey tooling, live push. Ideas we borrowed and built our own way: quarantine, poster studio, shopkeeper lane-full, "probably free", photos.

## 12. Roadmap (not built; ask the user before starting)

1. **Do the real field survey** of 10-20 lanes around Sitabuldi with the Admin tool (`docs/FIELD_SURVEY.md`), then pause/remove unsurveyed demo lanes. This matters more than any new feature.
2. Nearby-only check for community taps (GPS within ~100 m) and a simple trust score.
3. Keeper screen and photo suggestions **inside the app** (photo needs an image-picker library, so a native rebuild).
4. A before/after **kerb-count entry form** for the pilot so the impact page can show measured street counts.
5. Hindi/Marathi for the remaining English-only web screens.
6. Real payments (UPI) instead of simulated; accounts instead of device ids; multi-instance live stream (Redis or Postgres LISTEN/NOTIFY); migrations tool; staging environment; automatic backups (listed in `docs/DEVOPS.md` section 11).

## 13. Git and team workflow

- Branch per feature, small commits, **never commit directly to `main`**; merge through the company repo.
- Commit identity for this repo is configured per-repo (not the personal global one). Check `git config user.name` / `user.email` before committing. Claude commit trailer: `Co-Authored-By: Claude ... <noreply@anthropic.com>`.
- Before committing check `git status`: it must **not** list `node_modules/`, `.env`, or `android/`.
- **Do not push this repo to the public personal remote** (`personal`) while this file contains credentials (section 9a). Safest: `git remote remove personal` on every clone.
- Pushes are done by a human with GitHub access (Claude cannot). Pasting a push command with smart quotes (`“ ”`) breaks it; use plain quotes.
- Server layer rule: SQL only in `repositories/`; business rules in `services/`; routes stay thin; new endpoints need a zod schema in `schemas.js` and tests in `server/test/`.
- When adding a user-facing status, touch: `server/src/lib/slotState.js`, `dto.js`, web `lib/status.js` + `ui.jsx` icon + `i18n.js` (3 langs), app `types.ts`, `lib/status.ts` (`slotState` and `tone`), `SlotRow.tsx`, `i18n.ts`, the slot screen, and `docs/ROUND2.md`.

## 14. Where to read more

| File | Content |
|---|---|
| `docs/ROUND2.md` | everything added in Round 2, deploy notes, honest limits, next candidates |
| `docs/FIELD_SURVEY.md` | the SOP for walking real lanes (checklist, legal and width rules, permissions) |
| `docs/ARCHITECTURE.md` | how the pieces fit, slot status table, where to change what |
| `docs/DEVOPS.md` | hosting guide: env vars, nginx example (incl. live stream), backups, monitoring, rollbacks, known limits |
| `docs/LOCAL_DEV.md` | run everything on a Mac including the phone dev build |
| `docs/TROUBLESHOOTING.md` | symptom, cause, fix |
| `server/README.md`, `server/src/repositories/README.md`, `web/README.md` | API and layer details |
| `app/AGENTS.md` | rules for Expo work (read the versioned docs first) |

## 15. A good first 10 minutes for a new Claude session

1. Read this file, `docs/ROUND2.md`, and skim `docs/ARCHITECTURE.md`.
2. `cd server && npm install && npm run db:demo && npm test` to confirm a green baseline (needs local Postgres).
3. `cd web && npm install && npx vite build` to confirm the site builds.
4. Ask the user what they want next; propose from section 12. Say plainly what you can and cannot verify (device-only things).
5. Keep changes small, tested, and documented in `docs/ROUND2.md`; give the user the push command, do not push.
