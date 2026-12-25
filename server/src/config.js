// Every setting in one place. Values come from environment variables (see .env.example).
// Business numbers (grace period, vehicle limit ...) live here too, so a rule change is a one-line edit.

const list = (value) => value.split(',').map((x) => x.trim()).filter(Boolean);

export const config = {
  env: process.env.NODE_ENV || 'development',
  port: Number(process.env.PORT) || 4000,
  corsOrigins: list(process.env.CORS_ORIGIN || 'http://localhost:5173'),
  databaseUrl: process.env.DATABASE_URL || '',
  adminKey: process.env.ADMIN_KEY || '',
  // demo tools (another driver parks, rush hour, skip time). Switch OFF when the site is public for real users.
  demoMode: (process.env.DEMO_MODE ?? 'true') === 'true',
  // how many proxies sit in front of the API (nginx = 1). Needed so the rate limit sees each user's own address, not the proxy's.
  trustProxy: Number(process.env.TRUST_PROXY) || 0,
  // requests allowed per address per minute. The apps refresh every 8 seconds, so one open app uses about 40.
  rateLimitPerMin: Number(process.env.RATE_LIMIT_PER_MIN) || 600,
  autoVerifyHostSlots: (process.env.AUTO_VERIFY_HOST_SLOTS ?? 'true') === 'true',

  // rough sizes used to turn parked vehicles into kerb length freed (metres of main-road kerb per vehicle)
  kerbMetres: { car: 5.0, bike: 1.8 },

  rules: {
    graceMin: 10, // after the booked time ends a slot shows "frees soon" for this long, then "time over"
    holdMinMin: 15, // a keeper can mark a lane full for 15 minutes ...
    holdMaxMin: 240, // ... up to 4 hours (then it lapses by itself, so a forgotten button never blocks a lane for a day)
    pinAttempts: 5, // wrong PINs allowed per phone per lane ...
    pinLockMin: 15, // ... then that phone waits this long
    freshMin: 45, // a free slot counts as "confirmed free" for this long after someone parked, left or tapped "still free"; later it shows "Probably free"
    confirmDedupeMin: 5, // the same phone tapping "still free" again on the same slot within this time is ignored
    maxPendingPhotosPerDevice: 3, // photo suggestions a phone can have waiting for review (per 24 h)
    maxPendingPhotosPerLane: 10,
    reportMin: 30, // "occupied but shows free" report keeps a slot marked busy for this long
    quarantineReports: 2, // this many different devices reporting "blocked" or "wrong sign" ...
    quarantineWindowMin: 30, // ... within this many minutes ...
    quarantineMin: 120, // ... pauses the slot for this long (it shows as "blocked" and drivers are sent elsewhere)
    standOutMin: 90, // an auto that said "I am leaving" is counted away for this long, then as back again
    standMinBorrowMin: 15, // within this time of the stand's busy hours no more of the autos' bays are lent out
    rideWaitMin: 10, // a passenger's request for an auto lasts this long
    maxVehiclesPerDevice: 4,
    minDurationMin: 1, // 1 minute exists for the live demo. Real stays are 30 minutes to 4 hours
    maxDurationMin: 480,
  },
};
