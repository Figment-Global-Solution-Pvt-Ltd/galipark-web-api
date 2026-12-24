import assert from 'node:assert/strict';
import { beforeEach, test } from 'node:test';
import { createServices } from '../src/services/index.js';
import { carSlot, createClock, createFakeRepos } from './fakes.js';

let repos, clock, svc;
const ME = 'device-aaaaaaaa';
const OTHER = 'device-bbbbbbbb';

beforeEach(() => {
  repos = createFakeRepos({
    slots: [
      carSlot(),
      carSlot({ code: 'GP-SIT-015', label: '15' }),
      carSlot({ code: 'GP-SIT-021', label: '21', vehicle: 'bike' }),
      carSlot({ code: 'GP-DHA-102', label: '102', kind: 'private', pricePerHour: 20, ownerDeviceId: 'host-device', upi: 'k@upi' }),
    ],
  });
  clock = createClock();
  svc = createServices(repos, clock);
});

const addCar = (device = ME, number = 'MH31AB1234') => svc.vehicles.add(device, { number, nickname: 'Swift', type: 'car' });

test('vehicles: normalises the number, refuses duplicates and a 5th vehicle', async () => {
  const v = await addCar(ME, 'mh31 ab 1234');
  assert.equal(v.number, 'MH31AB1234');
  await assert.rejects(addCar(ME), { code: 'PLATE_DUPLICATE' });
  await assert.rejects(svc.vehicles.add(ME, { number: 'bad', type: 'car' }), { code: 'PLATE_INVALID' });
  for (const n of ['MH31AB0001', 'MH31AB0002', 'MH31AB0003']) await addCar(ME, n);
  await assert.rejects(addCar(ME, 'MH31AB0004'), { code: 'MAX_VEHICLES' });
});

test('parking: start -> slot becomes occupied for everyone with a masked number -> end frees it', async () => {
  const car = await addCar();
  const s = await svc.sessions.start(ME, { slotCode: 'GP-SIT-014', vehicleId: car.id, durationMin: 60 });
  assert.equal(s.paid, true); // free slot
  assert.equal(s.endsAt, '2026-12-19T11:00:00.000Z');

  const seen = await svc.slots.getByCode('GP-SIT-014');
  assert.equal(seen.status, 'occupied');
  assert.equal(seen.session.plate, 'MH 31 •• 1234');
  assert.equal(seen.session.id, undefined); // others never get ids

  await svc.sessions.end(ME, s.id);
  assert.equal((await svc.slots.getByCode('GP-SIT-014')).status, 'free');
});

test('parking: cannot take a taken slot, the wrong vehicle type, or park one vehicle twice', async () => {
  const car = await addCar();
  const other = await addCar(OTHER, 'MH49CD1273');
  await svc.sessions.start(ME, { slotCode: 'GP-SIT-014', vehicleId: car.id, durationMin: 30 });

  await assert.rejects(svc.sessions.start(OTHER, { slotCode: 'GP-SIT-014', vehicleId: other.id, durationMin: 30 }), { code: 'SLOT_NOT_FREE' });
  await assert.rejects(svc.sessions.start(OTHER, { slotCode: 'GP-SIT-021', vehicleId: other.id, durationMin: 30 }), { code: 'VEHICLE_TYPE_MISMATCH' });
  await assert.rejects(svc.sessions.start(ME, { slotCode: 'GP-SIT-015', vehicleId: car.id, durationMin: 30 }), { code: 'VEHICLE_PARKED' });
  await assert.rejects(svc.sessions.start(ME, { slotCode: 'GP-NOP-000', vehicleId: car.id, durationMin: 30 }), { code: 'SLOT_NOT_FOUND' });
  await assert.rejects(svc.sessions.start(ME, { slotCode: 'GP-SIT-015', vehicleId: car.id, durationMin: 9999 }), { code: 'DURATION_INVALID' });
});

test('parking: paid slot starts unpaid and can be paid; extend adds time and fee; time over flags an overstay', async () => {
  const car = await addCar();
  const s = await svc.sessions.start(ME, { slotCode: 'GP-DHA-102', vehicleId: car.id, durationMin: 60 });
  assert.equal(s.fee, 20);
  assert.equal(s.paid, false);
  assert.equal((await svc.sessions.markPaid(ME, s.id)).paid, true);

  const longer = await svc.sessions.extend(ME, s.id, 30);
  assert.equal(longer.fee, 30);
  assert.equal(longer.paid, false); // extra time must be paid too
  assert.equal(longer.durationMin, 90);

  clock.advance(90 + 11);
  assert.equal((await svc.slots.getByCode('GP-DHA-102')).status, 'over');
  const city = await svc.city.overview();
  assert.equal(city.overstays.length, 1);
  assert.equal(city.overstays[0].plate, 'MH 31 •• 1234');
});

test('parking: someone else cannot see or end my session', async () => {
  const car = await addCar();
  const s = await svc.sessions.start(ME, { slotCode: 'GP-SIT-014', vehicleId: car.id, durationMin: 30 });
  await assert.rejects(svc.sessions.get(OTHER, s.id), { code: 'SESSION_NOT_FOUND' });
  await assert.rejects(svc.sessions.end(OTHER, s.id), { code: 'SESSION_NOT_FOUND' });
  await svc.sessions.end(ME, s.id);
  await assert.rejects(svc.sessions.extend(ME, s.id, 30), { code: 'SESSION_ENDED' });
});

test('vehicles: cannot remove a parked vehicle', async () => {
  const car = await addCar();
  await svc.sessions.start(ME, { slotCode: 'GP-SIT-014', vehicleId: car.id, durationMin: 30 });
  await assert.rejects(svc.vehicles.remove(ME, car.id), { code: 'VEHICLE_PARKED' });
});

test('reports: "occupied" marks a free slot busy for 30 minutes only', async () => {
  await svc.slots.report('GP-SIT-015', { deviceId: ME, reason: 'occupied' });
  assert.equal((await svc.slots.getByCode('GP-SIT-015')).status, 'reported');
  clock.advance(31);
  assert.equal((await svc.slots.getByCode('GP-SIT-015')).status, 'free');
});

test('quarantine: 2 different devices reporting "blocked" pause the slot for 2 hours, one device alone does not', async () => {
  await svc.slots.report('GP-SIT-015', { deviceId: ME, reason: 'blocked' });
  await svc.slots.report('GP-SIT-015', { deviceId: ME, reason: 'blocked' }); // the same device twice is still one voice
  assert.equal((await svc.slots.getByCode('GP-SIT-015')).status, 'free');
  const second = await svc.slots.report('GP-SIT-015', { deviceId: 'another-device-0002', reason: 'sign' });
  assert.equal(second.slotPaused, true);
  assert.equal((await svc.slots.getByCode('GP-SIT-015')).status, 'blocked');
  clock.advance(119);
  assert.equal((await svc.slots.getByCode('GP-SIT-015')).status, 'blocked');
  clock.advance(2);
  assert.equal((await svc.slots.getByCode('GP-SIT-015')).status, 'free');
});

test('quarantine: reports more than 30 minutes apart do not add up', async () => {
  await svc.slots.report('GP-SIT-015', { deviceId: ME, reason: 'blocked' });
  clock.advance(31);
  await svc.slots.report('GP-SIT-015', { deviceId: 'another-device-0002', reason: 'blocked' });
  assert.equal((await svc.slots.getByCode('GP-SIT-015')).status, 'free');
});

test('city impact is worked out from real sessions', async () => {
  const car = await addCar();
  await svc.sessions.start(ME, { slotCode: 'GP-SIT-014', vehicleId: car.id, durationMin: 60 });
  const impact = await svc.city.impact();
  assert.equal(impact.sessions.last30Days, 1);
  assert.equal(impact.sessions.parkedNow, 1);
  assert.equal(impact.kerbMetresFreedNow, 5);
  assert.equal(impact.avgStayMin, 60);
  assert.equal(impact.byHourIst.length, 24);
});

test('host: lists a space, pauses it, and the dashboard adds up real bookings', async () => {
  const created = await svc.host.createSlot('host-device', { areaId: 'dharampeth', hostName: 'Kulkarni', vehicle: 'car', pricePerHour: 20, hours: '8 AM to 9 PM', upi: 'k@upi' });
  assert.equal(created.kind, 'private');

  const car = await addCar();
  await svc.sessions.start(ME, { slotCode: 'GP-DHA-102', vehicleId: car.id, durationMin: 60 });
  const dash = await svc.host.dashboard('host-device');
  assert.equal(dash.earnings.today, 20);
  assert.equal(dash.earnings.week.length, 7);
  assert.equal(dash.bookings[0].plate, 'MH 31 •• 1234');

  const paused = await svc.host.updateSlot('host-device', 'GP-DHA-102', { active: false });
  assert.equal(paused.status, 'paused');
  await assert.rejects(svc.host.updateSlot(ME, 'GP-DHA-102', { active: true }), { code: 'SLOT_NOT_FOUND' }); // not my slot
});
