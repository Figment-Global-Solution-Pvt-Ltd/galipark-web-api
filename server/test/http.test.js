import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { createApp } from '../src/app.js';
import { createRepositories } from '../src/repositories/index.js';
import { createServices } from '../src/services/index.js';
import { carSlot, createFakeRepos } from './fakes.js';

// Two servers: one with NO database (what runs today) and one with the fake repos (to check the HTTP layer end to end).
let bare, withData, bareUrl, dataUrl;
const DEVICE = { 'X-Device-Id': 'device-aaaaaaaa', 'Content-Type': 'application/json' };

before(async () => {
  bare = createApp(createServices(createRepositories(null))).listen(0);
  withData = createApp(createServices(createFakeRepos({ slots: [carSlot()] })), { databaseReady: true }).listen(0);
  bareUrl = `http://localhost:${bare.address().port}`;
  dataUrl = `http://localhost:${withData.address().port}`;
});
after(() => { bare.close(); withData.close(); });

test('health works without a database', async () => {
  const body = await (await fetch(`${bareUrl}/health`)).json();
  assert.deepEqual(body, { status: 'ok', database: 'not connected yet' });
});

test('data endpoints answer 503 DATABASE_NOT_READY until Postgres is connected', async () => {
  const res = await fetch(`${bareUrl}/api/slots`);
  assert.equal(res.status, 503);
  assert.equal((await res.json()).error.code, 'DATABASE_NOT_READY');
});

test('unknown route is a JSON 404', async () => {
  const res = await fetch(`${bareUrl}/api/nope`);
  assert.equal(res.status, 404);
  assert.equal((await res.json()).error.code, 'ROUTE_NOT_FOUND');
});

test('device id is required for vehicles, bad input is a clear 400', async () => {
  assert.equal((await (await fetch(`${dataUrl}/api/vehicles`)).json()).error.code, 'DEVICE_ID_REQUIRED');
  const bad = await fetch(`${dataUrl}/api/vehicles`, { method: 'POST', headers: DEVICE, body: JSON.stringify({ number: 'x', type: 'tank' }) });
  assert.equal(bad.status, 400);
  assert.equal((await bad.json()).error.code, 'VALIDATION_FAILED');
});

test('full journey over HTTP: save vehicle, scan slot, park, see it taken, leave', async () => {
  const post = (path, body) => fetch(`${dataUrl}${path}`, { method: 'POST', headers: DEVICE, body: JSON.stringify(body) });

  const { vehicle } = await (await post('/api/vehicles', { number: 'MH31AB1234', nickname: 'Swift', type: 'car' })).json();
  const slot = (await (await fetch(`${dataUrl}/api/slots/gp-sit-014`)).json()).slot; // lower case still works
  assert.equal(slot.status, 'free');

  const created = await post('/api/sessions', { slotCode: 'GP-SIT-014', vehicleId: vehicle.id, durationMin: 30 });
  assert.equal(created.status, 201);
  const { session } = await created.json();

  assert.equal((await (await fetch(`${dataUrl}/api/slots/GP-SIT-014`)).json()).slot.status, 'occupied');
  assert.equal((await post('/api/sessions', { slotCode: 'GP-SIT-014', vehicleId: vehicle.id, durationMin: 30 })).status, 409);

  assert.equal((await post(`/api/sessions/${session.id}/end`, {})).status, 200);
  assert.equal((await (await fetch(`${dataUrl}/api/slots/GP-SIT-014`)).json()).slot.status, 'free');
});
