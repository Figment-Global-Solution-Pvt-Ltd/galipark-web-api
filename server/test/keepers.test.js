import assert from 'node:assert/strict';
import { beforeEach, test } from 'node:test';
import { createServices } from '../src/services/index.js';
import { carSlot, createClock, createFakeRepos } from './fakes.js';

let repos, clock, svc;
const KEEPER = 'device-keeper1';
const LANE = 'L-SIT-3';

beforeEach(() => {
  repos = createFakeRepos({
    slots: [carSlot({ laneId: LANE }), carSlot({ code: 'GP-SIT-015', label: '15', laneId: LANE }), carSlot({ code: 'GP-SIT-016', label: '16', laneId: 'L-SIT-4' })],
    lanes: [{ id: LANE, areaId: 'sitabuldi', name: 'Lane 3', kind: 'public', lat: 1, lng: 1 }],
  });
  clock = createClock();
  svc = createServices(repos, clock);
});

test('keeper: needs the lane PIN, marks the lane full for everyone, and it lapses by itself', async () => {
  await assert.rejects(svc.keepers.markFull(LANE, KEEPER, { pin: '123456', minutes: 60, keeper: 'Raju' }), { code: 'PIN_WRONG' }); // no PIN issued yet
  const { pin } = await svc.keepers.issuePin(LANE);
  assert.match(pin, /^\d{6}$/);
  await assert.rejects(svc.keepers.markFull(LANE, KEEPER, { pin: '000000', minutes: 60, keeper: '' }), { code: 'PIN_WRONG' });
  await assert.rejects(svc.keepers.markFull(LANE, KEEPER, { pin, minutes: 5, keeper: '' }), { code: 'HOLD_MINUTES' });

  const r = await svc.keepers.markFull(LANE, KEEPER, { pin, minutes: 60, keeper: 'Raju, tea stall' });
  assert.equal(r.until, '2026-12-19T11:00:00.000Z');

  const a = await svc.slots.getByCode('GP-SIT-014');
  assert.equal(a.status, 'full');
  assert.equal(a.fullBy, 'Raju, tea stall');
  assert.equal((await svc.slots.getByCode('GP-SIT-016')).status, 'free'); // another lane is not affected

  // nobody can book a bay in a full lane
  const car = await svc.vehicles.add('driver-aaaaaaaa', { number: 'MH31AB1234', nickname: 'Swift', type: 'car' });
  await assert.rejects(svc.sessions.start('driver-aaaaaaaa', { slotCode: 'GP-SIT-014', vehicleId: car.id, durationMin: 30 }), { code: 'LANE_FULL' });

  clock.advance(61);
  assert.equal((await svc.slots.getByCode('GP-SIT-014')).status, 'free'); // lapsed, no job needed
});

test('keeper: "space again" ends it early, and a running booking is not touched', async () => {
  const car = await svc.vehicles.add('driver-aaaaaaaa', { number: 'MH31AB1234', nickname: 'Swift', type: 'car' });
  await svc.sessions.start('driver-aaaaaaaa', { slotCode: 'GP-SIT-014', vehicleId: car.id, durationMin: 60 });
  const { pin } = await svc.keepers.issuePin(LANE);
  await svc.keepers.markFull(LANE, KEEPER, { pin, minutes: 120, keeper: '' });
  assert.equal((await svc.slots.getByCode('GP-SIT-014')).status, 'occupied'); // the driver's booking still shows
  assert.equal((await svc.slots.getByCode('GP-SIT-015')).status, 'full');

  const done = await svc.keepers.reopen(LANE, KEEPER, { pin });
  assert.equal(done.released, true);
  assert.equal((await svc.slots.getByCode('GP-SIT-015')).status, 'free');
});

test('keeper: wrong PINs lock the phone for a while, and a new PIN replaces the old one', async () => {
  const { pin } = await svc.keepers.issuePin(LANE);
  for (let i = 0; i < 5; i++) await assert.rejects(svc.keepers.markFull(LANE, KEEPER, { pin: '999999', minutes: 60, keeper: '' }), { code: 'PIN_WRONG' });
  await assert.rejects(svc.keepers.markFull(LANE, KEEPER, { pin, minutes: 60, keeper: '' }), { code: 'PIN_LOCKED' }); // even the right one
  clock.advance(16);
  const ok = await svc.keepers.markFull(LANE, KEEPER, { pin, minutes: 60, keeper: '' });
  assert.equal(ok.ok, true);

  const next = await svc.keepers.issuePin(LANE);
  await assert.rejects(svc.keepers.markFull(LANE, 'device-other-2', { pin, minutes: 60, keeper: '' }), { code: 'PIN_WRONG' }); // old PIN is dead
  await svc.keepers.markFull(LANE, 'device-other-2', { pin: next.pin, minutes: 60, keeper: '' });
});
