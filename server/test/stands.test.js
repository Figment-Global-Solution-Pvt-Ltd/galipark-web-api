// The shared auto stand: 12 autos, 6 car bays in the lane, 3 autos to a bay, never more than 4 bays for the autos.
import assert from 'node:assert/strict';
import { beforeEach, test } from 'node:test';
import { parsePeaks, peakState } from '../src/lib/standShare.js';
import { createServices } from '../src/services/index.js';
import { carSlot, createClock, createFakeRepos } from './fakes.js';

const LANE = 'L-SIT-10';
const ME = 'driver-aaaaaaaa';
const AUTO = 'autophone-aaaa';
const PACT = { name: 'Test stand', autosTotal: 12, autosPerBay: 3, maxBays: 4, reserve: 1, peaks: '18:00-20:00', maxStayMin: 60, agreedCount: 9 };
const CODES = ['GP-SIT-041', 'GP-SIT-042', 'GP-SIT-043', 'GP-SIT-044', 'GP-SIT-045', 'GP-SIT-046'];
let repos, clock, svc, pin;

beforeEach(async () => {
  repos = createFakeRepos({
    slots: CODES.map((code) => carSlot({ code, label: code.slice(-2), laneId: LANE })),
    lanes: [{ id: LANE, areaId: 'sitabuldi', name: 'Lane 10', hint: '', kind: 'public', lat: 21.14, lng: 79.08 }],
  });
  clock = createClock(); // 10:00 UTC = 15:30 in India, outside the busy hours
  svc = createServices(repos, clock);
  await svc.stands.save(LANE, PACT);
  ({ pin } = await svc.keepers.issuePin(LANE));
});

const statuses = async () => (await svc.slots.list({})).map((s) => s.status);
const held = async () => (await statuses()).filter((s) => s === 'stand').length;
const leave = async (...autos) => { for (const autoNo of autos) await svc.stands.setAuto(LANE, AUTO, { pin, autoNo, here: false }); };
const myCar = (n = 'MH31AB1234') => svc.vehicles.add(ME, { number: n, type: 'car' });
const park = async (slotCode, durationMin = 30, n) => svc.sessions.start(ME, { slotCode, vehicleId: (await myCar(n)).id, durationMin });

test('nobody has said anything: every auto counts as here, so their full share is held', async () => {
  assert.equal(await held(), 4);
  assert.equal((await statuses()).filter((s) => s === 'free').length, 2);
});

test('bays are released as autos leave, and held again when they come back', async () => {
  await leave(4, 5, 6, 7, 8, 9, 10, 11, 12); // 3 autos left standing + 1 spare place = 2 bays
  assert.equal(await held(), 2);
  await leave(1, 2, 3);
  assert.equal(await held(), 0);
  await svc.stands.setAuto(LANE, AUTO, { pin, autoNo: 1, here: true });
  assert.equal(await held(), 1);
});

test('an auto marked away is counted as back after 90 minutes', async () => {
  await leave(1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12);
  clock.advance(91);
  assert.equal(await held(), 4);
});

test('busy hours hold the full share even when the autos are away', async () => {
  clock.advance(150); // 18:00 in India
  await leave(1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12);
  assert.equal(await held(), 4);
});

test('a held bay cannot be booked, and a stay on the lane has a limit', async () => {
  const car = await myCar();
  await assert.rejects(svc.sessions.start(ME, { slotCode: 'GP-SIT-041', vehicleId: car.id, durationMin: 30 }), { code: 'STAND_HELD' });
  await assert.rejects(svc.sessions.start(ME, { slotCode: 'GP-SIT-045', vehicleId: car.id, durationMin: 120 }), { code: 'STAND_LIMIT' });
  const s = await svc.sessions.start(ME, { slotCode: 'GP-SIT-045', vehicleId: car.id, durationMin: 45 });
  await assert.rejects(svc.sessions.extend(ME, s.id, 30), { code: 'STAND_LIMIT' });
});

test('a borrowed auto bay must be left before the busy hours', async () => {
  await leave(1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12);
  clock.advance(120); // 17:30, busy hours start in 30 minutes
  await leave(1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12);
  assert.equal((await svc.slots.getByCode('GP-SIT-041')).stand.maxStayMin, 30); // an auto bay, lent out
  assert.equal((await svc.slots.getByCode('GP-SIT-046')).stand.maxStayMin, 60); // always public
  await assert.rejects(park('GP-SIT-041', 45), { code: 'STAND_LIMIT' });
});

test('booking a released bay does not take another bay away from the other drivers', async () => {
  await leave(4, 5, 6, 7, 8, 9, 10, 11, 12);
  await park('GP-SIT-045');
  assert.equal(await held(), 2);
  assert.equal((await statuses()).filter((s) => s === 'free').length, 3);
});

test('the arrangement is refused when it cannot work or too few drivers agree', async () => {
  await assert.rejects(svc.stands.save(LANE, { ...PACT, agreedCount: 7 }), { code: 'STAND_NOT_AGREED' });
  await assert.rejects(svc.stands.save(LANE, { ...PACT, maxBays: 6 }), { code: 'STAND_PUBLIC_BAY' });
  await assert.rejects(svc.stands.save(LANE, { ...PACT, maxBays: 3 }), { code: 'STAND_TOO_SMALL' });
  await assert.rejects(svc.stands.save(LANE, { ...PACT, peaks: '20:00-08:00' }), { code: 'STAND_PEAKS' });
});

test('only someone with the lane PIN can say which autos are there', async () => {
  await assert.rejects(svc.stands.setAuto(LANE, AUTO, { pin: '000000', autoNo: 1, here: false }), { code: 'PIN_WRONG' });
});

test('a parked driver calls an auto, one auto takes the ride and is then away', async () => {
  await leave(4, 5, 6, 7, 8, 9, 10, 11, 12);
  const session = await park('GP-SIT-045');
  await assert.rejects(svc.stands.askRide('someone-else-1', session.id), { code: 'SESSION_NOT_FOUND' });
  const asked = await svc.stands.askRide(ME, session.id);
  assert.equal(asked.request.autoNo, null);
  assert.equal((await svc.stands.askRide(ME, session.id)).request.id, asked.request.id); // asking twice is one request

  const after = await svc.stands.takeRide(LANE, asked.request.id, AUTO, { pin, autoNo: 2 });
  assert.equal(after.autos[1].here, false);
  assert.equal(after.waiting.length, 0);
  assert.deepEqual(after.since, { parkings: 1, ridesAsked: 1, ridesTaken: 1 });
  await assert.rejects(svc.stands.takeRide(LANE, asked.request.id, AUTO, { pin, autoNo: 3 }), { code: 'RIDE_TAKEN' });
  assert.equal((await svc.stands.rideFor(ME, session.id)).request.autoNo, 2);
});

test('busy hours are India time', () => {
  assert.deepEqual(parsePeaks('08:00-10:30'), [[480, 630]]);
  assert.equal(peakState('15:00-16:00', new Date('2026-12-19T10:00:00Z')).inPeak, true); // 15:30 IST
});
