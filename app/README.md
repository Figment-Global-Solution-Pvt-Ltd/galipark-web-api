# GaliPark

Find, scan and park in unused side-lane space in Nagpur. Three parts in one repo:

| Folder | What | Run |
|---|---|---|
| `/` (root) | Android/iOS app: Expo SDK 58, React Native, TypeScript | `npx expo start --dev-client` |
| `web/` | Website: React + Vite (plain JS), mobile friendly, QR scan page, admin portal | `cd web && npm run dev` |
| `server/` | API: Node 22 + Express 5 + PostgreSQL | `cd server && npm run dev` |

The app and the website both talk to the same API. There is no sign-in: each device gets a random id.

**Docs:** see [docs/README.md](docs/README.md). Start with [docs/LOCAL_DEV.md](docs/LOCAL_DEV.md) to run it, [docs/DEVOPS.md](docs/DEVOPS.md) to host it, [docs/TROUBLESHOOTING.md](docs/TROUBLESHOOTING.md) when stuck.

## Run it locally (short)

```bash
brew services start postgresql@17 && createdb galipark
cd server && cp .env.example .env && npm install && npm run db:setup && npm run dev      # API on :4000
cd web && npm install && npm run dev                                                       # site on :5173
cp .env.example .env && npm install && npx expo run:android && npx expo start --dev-client # phone app
```

For a real phone, set `EXPO_PUBLIC_API_URL` in `.env` to `http://<your-mac-ip>:4000` (same Wi-Fi).

## What is inside

| Area | Screens |
|---|---|
| Driver | Language and first vehicle, Explore, Map, Scan, Slot detail, Booking, Live session with countdown, Summary, My parking, Profile, Vehicles, Add vehicle, Report |
| Host | Host dashboard, List a space, QR sticker |
| City | City impact (live tiles need the admin key on the web, sample charts), Overstays list |
| Demo | Demo tools, Demo QR codes |

Saved vehicles (up to 4) are kept on the server against the device id, so next time you only scan the QR and choose the time. Only language, onboarding and reminder flags stay on the phone.

## Live demo script (about 3 minutes)

1. Open the app, pick a language, add a vehicle (or Profile > Demo tools > Load sample vehicles).
2. **Explore**: show the live lane strip and the free slots near Sitabuldi.
3. Tap **Scan**, scan the printed QR `GP-SIT-014`. Pick the saved car and **Demo: 1 min**, then confirm.
4. Watch the countdown. The slot is now **Occupied** for everyone (check Explore).
5. A reminder fires at 30 seconds left, then the time-up prompt. Tap **Extend** or **I've left**.
6. Scan `GP-DHA-102` (private, paid) to show the UPI pay step.
7. Profile > **Earn from your parking space** shows what a house owner sees.
8. Profile > **City impact** shows what NMC and the traffic police would see.
9. Demo tools: **Another driver parks**, **Rush hour**, **Skip ahead 15 minutes** to show states live.

## Demo QR codes

| Code | Place | Type |
|---|---|---|
| GP-SIT-014 | Sitabuldi, Lane 3 | Public car slot, free |
| GP-SIT-024 | Sitabuldi, Lane 5 | Public bike slot, free |
| GP-DHA-102 | Dharampeth, Lane 7 | Private car slot, Rs 20 per hour |
| GP-SAD-207 | Sadar, Lane 2 | Private bike slot, Rs 10 per hour |
| GP-SIT-012 | Sitabuldi, Lane 3 | Bonus: occupied slot |

Each QR holds `galipark://slot/<code>`. The app also accepts the bare code, and you can type it on the Scan screen.

## Good to know

- Reminders are local notifications, scheduled on the phone. Allow notifications when asked.
- Payment is a mock UPI sheet. No money moves.
- Host and city screens use sample numbers and are labelled as such.
- Public lane slots are free. Only private slots inside an owner's own property carry a price.
- Other drivers are simulated and regenerated each time the app starts.
