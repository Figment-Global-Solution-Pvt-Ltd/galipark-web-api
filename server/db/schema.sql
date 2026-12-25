-- GaliPark database schema (PostgreSQL 17).
-- Safe to run more than once (everything is CREATE ... IF NOT EXISTS).
-- Column names are snake_case; the repositories turn them into the camelCase the API uses.
-- "Free" is never stored: a slot is free when it has no ACTIVE session (see src/lib/slotState.js).

-- ---------- places ----------

CREATE TABLE IF NOT EXISTS areas (
  id           text PRIMARY KEY,                  -- 'sitabuldi'
  code_prefix  text NOT NULL UNIQUE,              -- 'SIT'  -> slot codes GP-SIT-014
  name         text NOT NULL,
  landmark     text NOT NULL,
  lat          double precision NOT NULL,
  lng          double precision NOT NULL
);

CREATE TABLE IF NOT EXISTS lanes (
  id               text PRIMARY KEY,              -- 'L-SIT-3'
  area_id          text NOT NULL REFERENCES areas(id),
  name             text NOT NULL,                 -- 'Lane 3'
  hint             text NOT NULL DEFAULT '',
  kind             text NOT NULL CHECK (kind IN ('public', 'private')),
  host_name        text,                          -- private lanes only: 'Kulkarni Residence'
  owner_device_id  text,                          -- private lanes only: the host who owns it
  lat              double precision NOT NULL,
  lng              double precision NOT NULL
);
CREATE INDEX IF NOT EXISTS lanes_area_idx ON lanes (area_id);
-- one private lane per host per area (a host's slots in an area all sit in that lane)
CREATE UNIQUE INDEX IF NOT EXISTS lanes_one_per_host_area
  ON lanes (owner_device_id, area_id) WHERE owner_device_id IS NOT NULL;

CREATE TABLE IF NOT EXISTS slots (
  code             text PRIMARY KEY CHECK (code ~ '^GP-[A-Z]{3}-[0-9]{3}$'),   -- the code printed on the QR sticker
  lane_id          text NOT NULL REFERENCES lanes(id),
  area_id          text NOT NULL REFERENCES areas(id),
  label            text NOT NULL,                 -- bay number shown to drivers
  vehicle          text NOT NULL CHECK (vehicle IN ('car', 'bike')),
  kind             text NOT NULL CHECK (kind IN ('public', 'private')),
  price_per_hour   integer NOT NULL DEFAULT 0 CHECK (price_per_hour >= 0),     -- rupees, 0 = free (public lanes are always free)
  walk_min         integer NOT NULL DEFAULT 3,
  distance_m       integer NOT NULL DEFAULT 200,
  lat              double precision NOT NULL,
  lng              double precision NOT NULL,
  hours            text NOT NULL DEFAULT '6 AM to 11 PM',
  rules            text[] NOT NULL DEFAULT '{}',
  owner_device_id  text,                          -- private slots: the host
  upi              text,                          -- private slots: where the driver pays
  verified         boolean NOT NULL DEFAULT false, -- listed to drivers only after the rules are checked (NMC / admin)
  active           boolean NOT NULL DEFAULT true,  -- false = paused by the host
  created_at       timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT public_slots_are_free CHECK (kind = 'private' OR price_per_hour = 0)
);
CREATE INDEX IF NOT EXISTS slots_area_idx  ON slots (area_id, vehicle);
CREATE INDEX IF NOT EXISTS slots_lane_idx  ON slots (lane_id);
CREATE INDEX IF NOT EXISTS slots_owner_idx ON slots (owner_device_id) WHERE owner_device_id IS NOT NULL;

-- ---------- drivers (no sign-in: a device id the phone or browser makes once) ----------

CREATE TABLE IF NOT EXISTS vehicles (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  device_id   text NOT NULL,
  number      text NOT NULL,                      -- normalised, MH31AB1234
  nickname    text NOT NULL DEFAULT '',
  type        text NOT NULL CHECK (type IN ('car', 'bike')),
  created_at  timestamptz NOT NULL DEFAULT now(),
  UNIQUE (device_id, number)
);

CREATE TABLE IF NOT EXISTS sessions (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  slot_code     text NOT NULL REFERENCES slots(code),
  device_id     text NOT NULL,
  vehicle_id    uuid REFERENCES vehicles(id) ON DELETE SET NULL,   -- the plate below is a copy, so history survives a deleted vehicle
  plate         text NOT NULL,
  vehicle_type  text NOT NULL CHECK (vehicle_type IN ('car', 'bike')),
  started_at    timestamptz NOT NULL,
  ends_at       timestamptz NOT NULL,
  duration_min  integer NOT NULL CHECK (duration_min > 0),
  fee           integer NOT NULL DEFAULT 0 CHECK (fee >= 0),
  paid          boolean NOT NULL DEFAULT false,
  status        text NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'ended')),
  ended_at      timestamptz,
  created_at    timestamptz NOT NULL DEFAULT now()
);
-- The two rules only the database can guarantee when two people scan at the same moment:
CREATE UNIQUE INDEX IF NOT EXISTS sessions_one_active_per_slot    ON sessions (slot_code)  WHERE status = 'active';
CREATE UNIQUE INDEX IF NOT EXISTS sessions_one_active_per_vehicle ON sessions (vehicle_id) WHERE status = 'active';
CREATE INDEX IF NOT EXISTS sessions_device_idx ON sessions (device_id, started_at DESC);
CREATE INDEX IF NOT EXISTS sessions_slot_idx   ON sessions (slot_code, started_at DESC);

CREATE TABLE IF NOT EXISTS reports (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  slot_code   text NOT NULL REFERENCES slots(code),
  device_id   text NOT NULL,
  reason      text NOT NULL CHECK (reason IN ('occupied', 'blocked', 'sign', 'overstay', 'other')),
  created_at  timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS reports_slot_idx ON reports (slot_code, created_at DESC);

-- "free" = a driver tapped "Yes, still free" (community confirmation). Older databases get the wider list here (safe to repeat).
ALTER TABLE reports DROP CONSTRAINT IF EXISTS reports_reason_check;
ALTER TABLE reports ADD CONSTRAINT reports_reason_check CHECK (reason IN ('occupied', 'free', 'blocked', 'sign', 'overstay', 'other'));

-- ---------- field survey: real lanes checked on foot, with photos ----------
-- Photos are small (the browser shrinks them to about 100 KB before upload) and live in the database,
-- so hosting needs no file storage. Run `npm run db:schema` once after pulling this change (it is safe to repeat).

CREATE TABLE IF NOT EXISTS lane_surveys (
  lane_id          text PRIMARY KEY REFERENCES lanes(id) ON DELETE CASCADE,
  surveyed_at      timestamptz NOT NULL DEFAULT now(),
  surveyor         text NOT NULL DEFAULT '',                -- who walked the lane
  width_m          numeric(4,1),                             -- usable width between kerbs, metres
  lit              text NOT NULL DEFAULT 'unsure' CHECK (lit IN ('yes', 'no', 'unsure')),   -- street light at night
  no_parking_sign  boolean NOT NULL DEFAULT false,           -- is there a no-parking sign? (then it must NOT be listed)
  fits_car         boolean NOT NULL DEFAULT false,
  fits_bike        boolean NOT NULL DEFAULT true,
  entrance_note    text NOT NULL DEFAULT '',                 -- "enter from the pharmacy side, one way"
  notes            text NOT NULL DEFAULT ''
);

CREATE TABLE IF NOT EXISTS lane_photos (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  lane_id     text NOT NULL REFERENCES lanes(id) ON DELETE CASCADE,
  kind        text NOT NULL CHECK (kind IN ('entrance', 'side', 'night', 'sign', 'other')),
  mime        text NOT NULL CHECK (mime IN ('image/jpeg', 'image/png', 'image/webp')),
  bytes       bytea NOT NULL,
  created_at  timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS lane_photos_lane_idx ON lane_photos (lane_id, created_at);

-- ---------- photos suggested by local people ----------
-- 'pending' photos are invisible to drivers until the team approves them in Admin > Photo review. Photos added by the team are 'approved'.
ALTER TABLE lane_photos ADD COLUMN IF NOT EXISTS status text NOT NULL DEFAULT 'approved' CHECK (status IN ('approved', 'pending'));
ALTER TABLE lane_photos ADD COLUMN IF NOT EXISTS submitted_by text;
CREATE INDEX IF NOT EXISTS lane_photos_pending_idx ON lane_photos (status, created_at);

-- ---------- shopkeeper / watchman "lane full" button ----------
-- Each lane can get a 6-digit keeper PIN (Admin > Keepers). Only its hash is stored. With the PIN, a shopkeeper marks the whole
-- lane FULL for a while (cars parked there without the app) and drivers see it and are sent elsewhere. It lapses by itself.
ALTER TABLE lanes ADD COLUMN IF NOT EXISTS keeper_pin_hash text;

CREATE TABLE IF NOT EXISTS lane_holds (
  id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  lane_id      text NOT NULL REFERENCES lanes(id) ON DELETE CASCADE,
  keeper       text NOT NULL DEFAULT '',                 -- 'Raju, tea stall' (typed by the keeper)
  starts_at    timestamptz NOT NULL,
  until        timestamptz NOT NULL,
  released_at  timestamptz                                -- set when the keeper taps "space again"
);
CREATE INDEX IF NOT EXISTS lane_holds_lane_idx ON lane_holds (lane_id, until DESC);

-- ---------- shared auto stand ("Saanjha Gali") ----------
-- A public lane where autos already wait. It is not theirs and they are not removed: a written arrangement says how many
-- bays they get, and bays they do not need are released to drivers. See src/lib/standShare.js.
CREATE TABLE IF NOT EXISTS lane_stands (
  lane_id        text PRIMARY KEY REFERENCES lanes(id) ON DELETE CASCADE,
  name           text NOT NULL,
  autos_total    integer NOT NULL CHECK (autos_total BETWEEN 1 AND 40),
  autos_per_bay  integer NOT NULL CHECK (autos_per_bay BETWEEN 1 AND 4),   -- measured on the spot
  max_bays       integer NOT NULL CHECK (max_bays >= 1),                   -- the most bays the autos ever get
  reserve        integer NOT NULL DEFAULT 1 CHECK (reserve >= 0),          -- room kept for autos coming back
  peaks          text NOT NULL DEFAULT '',                                 -- '08:00-10:30,17:30-20:30' (India time)
  max_stay_min   integer NOT NULL DEFAULT 60 CHECK (max_stay_min >= 15),
  agreed_count   integer NOT NULL CHECK (agreed_count >= 0),               -- how many of the drivers agreed
  created_at     timestamptz NOT NULL DEFAULT now()
);

-- a row = this auto is away on a ride. No row = it is counted as standing there.
CREATE TABLE IF NOT EXISTS stand_autos (
  lane_id  text NOT NULL REFERENCES lanes(id) ON DELETE CASCADE,
  auto_no  integer NOT NULL CHECK (auto_no >= 1),
  out_at   timestamptz NOT NULL,
  PRIMARY KEY (lane_id, auto_no)
);

-- a driver who has just parked asks the stand for an auto for the last stretch
CREATE TABLE IF NOT EXISTS ride_requests (
  id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  lane_id      text NOT NULL REFERENCES lanes(id) ON DELETE CASCADE,
  session_id   uuid NOT NULL REFERENCES sessions(id) ON DELETE CASCADE,
  device_id    text NOT NULL,
  created_at   timestamptz NOT NULL,
  auto_no      integer,
  accepted_at  timestamptz
);
CREATE INDEX IF NOT EXISTS ride_requests_lane_idx ON ride_requests (lane_id, created_at DESC);
CREATE INDEX IF NOT EXISTS ride_requests_session_idx ON ride_requests (session_id, created_at DESC);
