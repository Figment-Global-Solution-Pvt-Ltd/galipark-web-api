# Run GaliPark on your Mac

Four things run: **Postgres**, the **API** (port 4000), the **website** (port 5173) and, optionally, the **phone app**.

## 1. Database (once)

```bash
brew services start postgresql@17
createdb galipark                      # only the first time
cd server && cp .env.example .env      # defaults work on a Mac with Homebrew Postgres
npm install
npm run db:setup                       # tables + areas/lanes/slots + demo activity
```

## 2. API

```bash
cd server
npm run dev                            # restarts on file changes
curl localhost:4000/health             # {"status":"ok","database":"connected"}
```

Admin key for local work is in `server/.env` (`ADMIN_KEY=galipark-admin`). Run `npm run db:demo` any time to make the lanes busy again.

## 3. Website

```bash
cd web
npm install
npm run dev                            # http://localhost:5173  (the /api calls are proxied to port 4000)
```

On your phone (same Wi-Fi) open `http://<your-mac-ip>:5173`. Your Mac's IP was `10.214.193.241`, it can change, check with `ipconfig getifaddr en0`.

**QR scanning on a phone:** browsers only allow the live camera on `https` or `localhost`. Over plain `http://10.x.x.x:5173` the page shows "Take or choose a photo of the QR" instead, which opens the phone's own camera and works everywhere. For the live camera run `npm run dev:https` and open `https://<mac-ip>:5173`, accept the browser's self-signed certificate warning once. (The API proxy works the same.)

## 4. Phone app (development build)

The app is Expo SDK 58 with native code, so Expo Go may not be enough, use a development build.

```bash
# project root
cp .env.example .env                   # EXPO_PUBLIC_API_URL=http://10.214.193.241:4000
npm install
npx expo run:android                   # phone plugged in with USB debugging, builds and installs
#   or:  npx expo run:ios              # needs Xcode
npx expo start --dev-client            # then open the installed app
```

- The app finds the API in this order: `EXPO_PUBLIC_API_URL` from `.env`, otherwise the same computer that runs Metro on port 4000.
- Phone and Mac must be on the **same Wi-Fi**. The API listens on all interfaces. If the first call is blocked, allow incoming connections for Node in macOS **System Settings > Network > Firewall**.
- After changing `.env` restart Metro with `npx expo start --dev-client -c`.
- Android debug builds already allow plain `http`. iOS is allowed for local network addresses through `NSAllowsLocalNetworking` in `app.json`. **Release builds must use https.**
- Cloud build with EAS: `npx eas-cli build -p android --profile development` (uses the IP in `eas.json`).

A red banner "Cannot reach the GaliPark server" in the app means the phone cannot reach the API: see TROUBLESHOOTING.md.

## 5. Tests and checks

```bash
cd server && npm test                  # 29 tests, the database ones need Postgres running
cd web && npx vite build               # website builds
npx tsc --noEmit                       # app type check (project root)
npx expo lint                          # app lint
```

`npx expo lint` currently reports problems in files that were there before the API work (Toast, PaySheet, summary, a few effects). They do not stop the app from running.
