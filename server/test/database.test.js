// Runs the real services against the real Postgres database. Skipped when DATABASE_URL is empty.
// Needs `npm run db:setup` once. Every row it creates belongs to a "test-" device and is deleted afterwards.
import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { createApp } from '../src/app.js';
import { createDb } from '../src/db.js';
import { createRepositories } from '../src/repositories/index.js';
import { createServices } from '../src/services/index.js';

const db = createDb();
const skip = db ? false : 'DATABASE_URL is not set';
const DEVICE = `test-device-${Date.now()}`;
const HOST = `test-host-${Date.now()}`;
let server, url;
const ADMIN = { 'X-Admin-Key': process.env.ADMIN_KEY ?? '' };

const call = (method, path, body, device = DEVICE) =>
  fetch(`${url}${path}`, { method, headers: { 'X-Device-Id': device, 'Content-Type': 'application/json' }, body: body ? JSON.stringify(body) : undefined });

async function cleanup() {
  await db.query('DELETE FROM reports WHERE device_id = ANY($1)', [[DEVICE, HOST]]);
  await db.query('DELETE FROM sessions WHERE device_id = ANY($1) OR slot_code IN (SELECT code FROM slots WHERE owner_device_id = $2)', [[DEVICE, `${DEVICE}-b`], HOST]);
  await db.query('DELETE FROM vehicles WHERE device_id = ANY($1)', [[DEVICE, `${DEVICE}-b`]]);
  await db.query('DELETE FROM slots WHERE owner_device_id = $1', [HOST]);
  await db.query('DELETE FROM lanes WHERE owner_device_id = $1', [HOST]);
  await db.query(`DELETE FROM slots WHERE lane_id IN (SELECT id FROM lanes WHERE area_id = 'zzzarea')`);
  await db.query(`DELETE FROM lanes WHERE area_id = 'zzzarea'`);
  await db.query(`DELETE FROM areas WHERE id = 'zzzarea'`);
}

before(async () => {
  if (!db) return;
  await cleanup();
  server = createApp(createServices(createRepositories(db)), { databaseReady: true }).listen(0);
  url = `http://localhost:${server.address().port}`;
});
after(async () => {
  if (!db) return;
  await cleanup();
  server.close();
  await db.end();
});

test('catalog comes from the database', { skip }, async () => {
  const { areas } = await (await fetch(`${url}/api/areas`)).json();
  assert.ok(areas.length >= 6);
  const { slots } = await (await fetch(`${url}/api/slots?areaId=sitabuldi&vehicle=car`)).json();
  assert.ok(slots.length >= 4 && slots.every((s) => s.vehicle === 'car' && s.areaId === 'sitabuldi'));
  const { slot } = await (await fetch(`${url}/api/slots/GP-SIT-012`)).json();
  assert.equal(slot.status, 'occupied'); // a seeded "other driver"
  assert.match(slot.session.plate, /••/); // masked
  assert.equal((await fetch(`${url}/api/slots/GP-ZZZ-999`)).status, 404);
});

test('a driver journey on the real database', { skip }, async () => {
  const added = await call('POST', '/api/vehicles', { number: 'mh31 zz 0001', nickname: 'Test bike', type: 'bike' });
  assert.equal(added.status, 201);
  const { vehicle } = await added.json();
  assert.equal(vehicle.number, 'MH31ZZ0001');
  assert.equal((await call('POST', '/api/vehicles', { number: 'MH31ZZ0001', type: 'bike' })).status, 409); // duplicate

  const started = await call('POST', '/api/sessions', { slotCode: 'GP-DHA-051', vehicleId: vehicle.id, durationMin: 45 });
  assert.equal(started.status, 201);
  const { session } = await started.json();
  assert.equal((await (await fetch(`${url}/api/slots/GP-DHA-051`)).json()).slot.status, 'occupied');

  const extended = await (await call('POST', `/api/sessions/${session.id}/extend`, { addMin: 30 })).json();
  assert.equal(extended.session.durationMin, 75);
  assert.equal((await call('GET', `/api/sessions/${session.id}`, null, 'test-someone-else')).status, 404);
  assert.equal((await call('DELETE', `/api/vehicles/${vehicle.id}`)).status, 409); // parked

  assert.equal((await call('POST', `/api/sessions/${session.id}/end`)).status, 200);
  assert.equal((await (await fetch(`${url}/api/slots/GP-DHA-051`)).json()).slot.status, 'free');
  assert.equal((await call('GET', '/api/sessions?status=ended')).status, 200);
  assert.equal((await call('DELETE', `/api/vehicles/${vehicle.id}`)).status, 204);
});

test('two drivers scan the same slot at the same moment: exactly one wins', { skip }, async () => {
  const other = `${DEVICE}-b`;
  const mine = (await (await call('POST', '/api/vehicles', { number: 'MH31ZZ0002', type: 'bike' })).json()).vehicle;
  const theirs = (await (await call('POST', '/api/vehicles', { number: 'MH31ZZ0003', type: 'bike' }, other)).json()).vehicle;
  const results = await Promise.all([
    call('POST', '/api/sessions', { slotCode: 'GP-DHA-052', vehicleId: mine.id, durationMin: 30 }),
    call('POST', '/api/sessions', { slotCode: 'GP-DHA-052', vehicleId: theirs.id, durationMin: 30 }, other),
  ]);
  assert.deepEqual(results.map((r) => r.status).sort(), [201, 409]);
  const loser = await results.find((r) => r.status === 409).json();
  assert.equal(loser.error.code, 'SLOT_NOT_FREE');
});

test('reports and the host journey on the real database', { skip }, async () => {
  assert.equal((await call('POST', '/api/slots/GP-DHA-053/reports', { reason: 'occupied' })).status, 201);
  assert.equal((await (await fetch(`${url}/api/slots/GP-DHA-053`)).json()).slot.status, 'reported');

  const created = await call('POST', '/api/host/slots', { areaId: 'ramdaspeth', hostName: 'Test Host', vehicle: 'car', pricePerHour: 25, hours: '9 AM to 6 PM', upi: 'test@upi' }, HOST);
  assert.equal(created.status, 201);
  const { slot } = await created.json();
  assert.match(slot.code, /^GP-RAM-3\d\d$/);
  assert.equal(slot.kind, 'private');

  const paused = await (await call('PATCH', `/api/host/slots/${slot.code}`, { active: false }, HOST)).json();
  assert.equal(paused.slot.status, 'paused');
  assert.equal((await call('PATCH', `/api/host/slots/${slot.code}`, { active: true })).status, 404); // not mine

  const dash = await (await call('GET', '/api/host/dashboard', null, HOST)).json();
  assert.equal(dash.spaces, 1);
  assert.equal(dash.earnings.week.length, 7);
});

test('seeded demo host has real earnings and the city view sees overstays', { skip }, async () => {
  const dash = await (await call('GET', '/api/host/dashboard', null, 'demo-host-kulkarni')).json();
  assert.ok(dash.spaces >= 4);
  assert.ok(dash.earnings.month > 0 || dash.earnings.week.some((d) => d.amount > 0));
  const city = await (await fetch(`${url}/api/city/overview`, { headers: ADMIN })).json();
  assert.ok(city.slots.total >= 90);
  assert.ok(city.overstays.length >= 1);
});

test('admin: add an area, a lane and a slot, verify and delete, and the key is required', { skip }, async () => {
  const admin = (method, path, body) => fetch(`${url}/api/admin${path}`, { method, headers: { ...ADMIN, 'Content-Type': 'application/json' }, body: body ? JSON.stringify(body) : undefined });

  if (process.env.ADMIN_KEY) assert.equal((await fetch(`${url}/api/admin/slots`)).status, 401);

  const area = await admin('POST', '/areas', { name: 'ZZZArea', codePrefix: 'ZZA', lat: 21.1, lng: 79.1 });
  assert.equal(area.status, 201);
  assert.equal((await admin('POST', '/areas', { name: 'ZZZArea', codePrefix: 'ZZA', lat: 21.1, lng: 79.1 })).status, 409);

  const { lane } = await (await admin('POST', '/lanes', { areaId: 'zzzarea', name: 'Test lane', hint: 'for tests', kind: 'public', lat: 21.1, lng: 79.1 })).json();
  assert.equal(lane.id, 'L-ZZA-1');

  const created = await admin('POST', '/slots', { laneId: lane.id, vehicle: 'car', pricePerHour: 50 });
  const { slot } = await created.json();
  assert.equal(slot.code, 'GP-ZZA-301');
  assert.equal(slot.pricePerHour, 0); // a public lane is always free
  assert.equal(slot.verified, true);

  const hidden = await (await admin('PATCH', `/slots/${slot.code}`, { verified: false })).json();
  assert.equal(hidden.slot.verified, false);
  const visible = await (await fetch(`${url}/api/slots?areaId=zzzarea`)).json();
  assert.equal(visible.slots.length, 0); // drivers do not see unverified slots

  assert.equal((await admin('DELETE', `/slots/${slot.code}`)).status, 204);
});

test('demo tools: another driver parks and leaves, time can be skipped, reset clears my data', { skip }, async () => {
  const time = await (await fetch(`${url}/api/time`)).json();
  assert.equal(time.demoMode, true);
  const parked = await (await fetch(`${url}/api/demo/other-parks`, { method: 'POST' })).json();
  assert.match(parked.slotCode, /^GP-/);
  assert.equal((await (await fetch(`${url}/api/slots/${parked.slotCode}`)).json()).slot.status, 'occupied');
  const left = await (await fetch(`${url}/api/demo/other-leaves`, { method: 'POST' })).json();
  assert.match(left.slotCode, /^GP-/);

  const skipped = await (await fetch(`${url}/api/demo/skip-time`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ minutes: 15 }) })).json();
  assert.equal(skipped.offsetMin, 15);
  assert.equal((await call('POST', '/api/demo/reset')).status, 200); // also puts the clock back
  assert.equal((await (await fetch(`${url}/api/time`)).json()).now.slice(0, 13), new Date().toISOString().slice(0, 13));
});
