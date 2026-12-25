// Database helper:  node db/cli.js <command>
//   schema   create the tables (safe to repeat)
//   seed     insert/refresh areas, lanes and slots (safe to repeat)
//   demo     replace the "other drivers" and last week's host bookings with fresh ones relative to now
//   reset    drop everything, then schema + seed + demo   (local development only)
import { readFileSync } from 'node:fs';
import pg from 'pg';
import { config } from '../src/config.js';
import { calcFee } from '../src/lib/fee.js';
import { hashPin } from '../src/services/keepers.js';
import { AREAS, HOSTS, LANES, OTHER_DRIVERS, OTHER_DRIVERS_DEVICE, PRIVATE_RULES, PUBLIC_RULES, SLOTS } from './seed-data.js';

const here = (file) => new URL(file, import.meta.url);
const MIN = 60 * 1000;

async function schema(db) {
  await db.query(readFileSync(here('./schema.sql'), 'utf8'));
  console.log('schema ready');
}

async function seed(db) {
  for (const [id, prefix, name, landmark, lat, lng] of AREAS) {
    await db.query(
      `INSERT INTO areas (id, code_prefix, name, landmark, lat, lng) VALUES ($1,$2,$3,$4,$5,$6)
       ON CONFLICT (id) DO UPDATE SET code_prefix=$2, name=$3, landmark=$4, lat=$5, lng=$6`,
      [id, prefix, name, landmark, lat, lng],
    );
  }

  for (const [id, areaId, name, hint, kind, hostKey, lat, lng] of LANES) {
    const host = hostKey ? HOSTS[hostKey] : null;
    await db.query(
      `INSERT INTO lanes (id, area_id, name, hint, kind, host_name, owner_device_id, lat, lng) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9)
       ON CONFLICT (id) DO UPDATE SET area_id=$2, name=$3, hint=$4, kind=$5, host_name=$6, owner_device_id=$7, lat=$8, lng=$9`,
      [id, areaId, name, hint, kind, host?.name ?? null, host?.deviceId ?? null, lat, lng],
    );
  }

  // bays sit side by side along their lane, so map markers do not land on top of each other
  const indexInLane = new Map();
  for (const [code, laneId, label, vehicle, walkMin, distanceM, price] of SLOTS) {
    const lane = LANES.find((l) => l[0] === laneId);
    const [, areaId, , , kind, hostKey, laneLat, laneLng] = lane;
    const host = hostKey ? HOSTS[hostKey] : null;
    const j = indexInLane.get(laneId) ?? 0;
    indexInLane.set(laneId, j + 1);
    await db.query(
      `INSERT INTO slots (code, lane_id, area_id, label, vehicle, kind, price_per_hour, walk_min, distance_m, lat, lng, hours, rules,
                          owner_device_id, upi, verified, active)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,true,true)
       ON CONFLICT (code) DO UPDATE SET lane_id=$2, area_id=$3, label=$4, vehicle=$5, kind=$6, price_per_hour=$7, walk_min=$8,
         distance_m=$9, lat=$10, lng=$11, hours=$12, rules=$13, owner_device_id=$14, upi=$15`,
      [code, laneId, areaId, label, vehicle, kind, price, walkMin, distanceM, laneLat + j * 0.00012, laneLng + j * 0.00016,
        kind === 'public' ? '6 AM to 11 PM' : '8 AM to 9 PM', kind === 'public' ? PUBLIC_RULES : PRIVATE_RULES,
        host?.deviceId ?? null, host?.upi ?? null],
    );
  }
  console.log(`seeded ${AREAS.length} areas, ${LANES.length} lanes, ${SLOTS.length} slots`);
}

async function demo(db) {
  const now = Date.now();
  // remove the previous demo activity (only rows that belong to demo devices)
  await db.query(`DELETE FROM sessions WHERE device_id = $1 OR device_id LIKE 'demo-history-%'`, [OTHER_DRIVERS_DEVICE]);
  await db.query(`DELETE FROM vehicles WHERE device_id = $1`, [OTHER_DRIVERS_DEVICE]);

  const insert = (slot, vehicleId, plate, type, startedAt, endsAt, device, status) => {
    const duration = Math.round((endsAt - startedAt) / MIN);
    return db.query(
      `INSERT INTO sessions (slot_code, device_id, vehicle_id, plate, vehicle_type, started_at, ends_at, duration_min, fee, paid, status, ended_at)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,true,$10,$11)`,
      [slot.code, device, vehicleId, plate, type, new Date(startedAt), new Date(endsAt), duration,
        calcFee(slot.price, duration), status, status === 'ended' ? new Date(endsAt - 4 * MIN) : null],
    );
  };
  const slotOf = (code) => {
    const [, , , , , , price] = SLOTS.find((s) => s[0] === code);
    return { code, price };
  };

  // other drivers who are parked right now
  for (const [code, plate, type, agoMin, leftMin] of OTHER_DRIVERS) {
    const { rows } = await db.query(
      `INSERT INTO vehicles (device_id, number, nickname, type) VALUES ($1,$2,'',$3) RETURNING id`, [OTHER_DRIVERS_DEVICE, plate, type]);
    await insert(slotOf(code), rows[0].id, plate, type, now - agoMin * MIN, now + leftMin * MIN, OTHER_DRIVERS_DEVICE, 'active');
  }

  // last week of finished bookings on every private slot, so the host dashboard has real numbers to add up
  const platePool = ['MH31AB4821', 'MH49CD1273', 'MH31EF7712', 'MH31GH3305', 'MH40ZA4471', 'MH31JK9018'];
  let n = 0;
  for (const [code, , , vehicle, , , price] of SLOTS.filter((s) => s[6] > 0)) {
    for (let day = 0; day < 7; day++) {
      const trips = (day + n) % 3 === 0 ? 2 : 1;
      for (let t = 0; t < trips; t++) {
        const start = new Date(now);
        start.setDate(start.getDate() - day);
        start.setHours(9 + ((n + t * 4 + day) % 8), 0, 0, 0);
        if (start.getTime() > now - 3 * 60 * MIN) continue; // keep history in the past
        const minutes = [60, 90, 120, 180][(n + day + t) % 4];
        await insert({ code, price }, null, platePool[(n + day + t) % platePool.length], vehicle, start.getTime(),
          start.getTime() + minutes * MIN, `demo-history-${n}`, 'ended');
      }
    }
    n++;
  }
  await demoStand(db, now);
  console.log('demo activity refreshed (other drivers parked now, host history for the last 7 days)');
}

// A DEMO shared auto stand (no real drivers were asked): Sitabuldi Lane 10, 12 autos, 3 of them standing there now.
async function demoStand(db, now) {
  const lane = 'L-SIT-10';
  await db.query(
    `INSERT INTO lane_stands (lane_id, name, autos_total, autos_per_bay, max_bays, reserve, peaks, max_stay_min, agreed_count)
     VALUES ($1, 'Cinema Road auto stand (demo)', 12, 3, 4, 1, '08:00-10:30,17:30-20:30', 60, 9) ON CONFLICT (lane_id) DO NOTHING`, [lane]);
  await db.query('DELETE FROM stand_autos WHERE lane_id = $1', [lane]);
  for (let autoNo = 4; autoNo <= 12; autoNo++) await db.query('INSERT INTO stand_autos (lane_id, auto_no, out_at) VALUES ($1,$2,$3)', [lane, autoNo, new Date(now)]);
  // a known PIN for the demo only, and never over a PIN the team has already given
  await db.query('UPDATE lanes SET keeper_pin_hash = $2 WHERE id = $1 AND keeper_pin_hash IS NULL', [lane, hashPin(lane, DEMO_STAND_PIN)]);
}
const DEMO_STAND_PIN = '246810';

const commands = { schema, seed, demo };

if (!config.databaseUrl) {
  console.error('DATABASE_URL is empty. Copy .env.example to .env and set it.');
  process.exit(1);
}
const command = process.argv[2];
if (command !== 'reset' && !commands[command]) {
  console.error('Use: node db/cli.js schema | seed | demo | reset');
  process.exit(1);
}
if (command === 'reset' && config.env === 'production') {
  console.error('Refusing to reset a production database.');
  process.exit(1);
}

const db = new pg.Client({ connectionString: config.databaseUrl });
await db.connect();
try {
  if (command === 'reset') {
    await db.query(readFileSync(here('./drop.sql'), 'utf8'));
    console.log('old tables dropped');
    await schema(db);
    await seed(db);
    await demo(db);
  } else {
    await commands[command](db);
  }
} finally {
  await db.end();
}
