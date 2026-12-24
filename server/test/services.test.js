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

// ---------- field survey ----------

const TINY_JPEG = 'data:image/jpeg;base64,' + Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0, 16, 0x4a, 0x46, 0x49, 0x46, 0, 1]).toString('base64');
const survey = { surveyor: 'Asha', widthM: 6.5, lit: 'yes', noParkingSign: false, fitsCar: true, fitsBike: true, entranceNote: 'enter from pharmacy side' };

test('survey: needs a real lane, saves the checklist and fixes the map position', async () => {
  const lane = { id: 'L-SIT-3', areaId: 'sitabuldi', name: 'Lane 3', kind: 'public', lat: 21.1, lng: 79.0 };
  repos = createFakeRepos({ slots: [carSlot()], lanes: [lane] });
  svc = createServices(repos, clock);

  await assert.rejects(svc.surveys.save('L-NOPE-1', survey), { code: 'LANE_NOT_FOUND' });
  assert.equal((await svc.surveys.get('L-SIT-3')).surveyed, false);

  const saved = await svc.surveys.save('L-SIT-3', { ...survey, lat: 21.1468, lng: 79.0856 });
  assert.equal(saved.surveyed, true);
  assert.equal(saved.survey.widthM, 6.5);
  assert.deepEqual([lane.lat, lane.lng], [21.1468, 79.0856]);
});

test('survey: a lane with a no-parking sign cannot be marked as fitting vehicles', async () => {
  repos = createFakeRepos({ lanes: [{ id: 'L-SIT-3', areaId: 'sitabuldi', name: 'Lane 3', kind: 'public', lat: 1, lng: 1 }] });
  svc = createServices(repos, clock);
  await assert.rejects(svc.surveys.save('L-SIT-3', { ...survey, noParkingSign: true }), { code: 'SURVEY_CONFLICT' });
  const ok = await svc.surveys.save('L-SIT-3', { ...survey, noParkingSign: true, fitsCar: false, fitsBike: false });
  assert.equal(ok.survey.noParkingSign, true);
});

test('survey photos: only real small pictures, at most 8 per lane', async () => {
  repos = createFakeRepos({ lanes: [{ id: 'L-SIT-3', areaId: 'sitabuldi', name: 'Lane 3', kind: 'public', lat: 1, lng: 1 }] });
  svc = createServices(repos, clock);

  await assert.rejects(svc.surveys.addPhoto('L-SIT-3', { kind: 'entrance', dataUrl: 'data:text/html;base64,PGI+' }), { code: 'PHOTO_INVALID' });
  // claims to be a jpeg but is not
  await assert.rejects(svc.surveys.addPhoto('L-SIT-3', { kind: 'entrance', dataUrl: 'data:image/jpeg;base64,' + Buffer.from('<script>alert(1)</script>').toString('base64') }), { code: 'PHOTO_INVALID' });
  const big = 'data:image/jpeg;base64,' + Buffer.concat([Buffer.from([0xff, 0xd8]), Buffer.alloc(500 * 1024)]).toString('base64');
  await assert.rejects(svc.surveys.addPhoto('L-SIT-3', { kind: 'entrance', dataUrl: big }), { code: 'PHOTO_TOO_BIG' });

  const first = await svc.surveys.addPhoto('L-SIT-3', { kind: 'entrance', dataUrl: TINY_JPEG });
  assert.equal((await svc.surveys.photo(first.id)).mime, 'image/jpeg');
  assert.equal((await svc.surveys.get('L-SIT-3')).photos.length, 1);

  for (let i = 0; i < 7; i++) await svc.surveys.addPhoto('L-SIT-3', { kind: 'side', dataUrl: TINY_JPEG });
  await assert.rejects(svc.surveys.addPhoto('L-SIT-3', { kind: 'side', dataUrl: TINY_JPEG }), { code: 'PHOTO_LIMIT' });

  await svc.surveys.deletePhoto(first.id);
  await assert.rejects(svc.surveys.photo(first.id), { code: 'PHOTO_NOT_FOUND' });
});

test('freshness: a slot says when anyone last parked, left or reported there', async () => {
  assert.equal((await svc.slots.getByCode('GP-SIT-014')).updatedAt, null); // nothing has happened yet

  const car = await addCar();
  await svc.sessions.start(ME, { slotCode: 'GP-SIT-014', vehicleId: car.id, durationMin: 60 });
  const parkedAt = (await svc.slots.getByCode('GP-SIT-014')).updatedAt;
  assert.equal(parkedAt, clock().toISOString());

  clock.advance(20);
  const [s] = await svc.sessions.list(ME, 'active');
  await svc.sessions.end(ME, s.id);
  assert.equal((await svc.slots.getByCode('GP-SIT-014')).updatedAt, clock().toISOString()); // leaving counts too

  clock.advance(5);
  await svc.slots.report('GP-SIT-015', { deviceId: OTHER, reason: 'occupied' });
  assert.equal((await svc.slots.getByCode('GP-SIT-015')).updatedAt, clock().toISOString());
});

test('live city: counts agree with the driver screens and the feed hides vehicle numbers', async () => {
  const car = await addCar();
  await svc.sessions.start(ME, { slotCode: 'GP-SIT-014', vehicleId: car.id, durationMin: 60 });
  const live = await svc.city.live();
  assert.equal(live.slots.free + live.slots.parked, live.slots.open);
  assert.equal(live.slots.parked, 1);
  assert.equal(live.feed[0].type, 'parked');
  assert.ok(!JSON.stringify(live).includes('MH31'));
});

test('community: "still free" confirms a slot, cancels a stale "occupied" report, and is ignored on a booked slot', async () => {
  // nobody has said anything yet: free, but only "unconfirmed" (the app shows "Probably free")
  let s = await svc.slots.getByCode('GP-SIT-015');
  assert.equal(s.status, 'free');
  assert.equal(s.confidence, 'unconfirmed');

  const first = await svc.slots.report('GP-SIT-015', { deviceId: ME, reason: 'free' });
  assert.equal(first.counted, true);
  s = await svc.slots.getByCode('GP-SIT-015');
  assert.equal(s.confidence, 'confirmed');
  assert.equal(s.confirmedAt, clock().toISOString());

  // the same phone tapping again straight away is ignored
  assert.equal((await svc.slots.report('GP-SIT-015', { deviceId: ME, reason: 'free' })).counted, false);

  // it stops being "confirmed" after 45 minutes
  clock.advance(46);
  assert.equal((await svc.slots.getByCode('GP-SIT-015')).confidence, 'unconfirmed');

  // "taken" marks it busy; a newer "still free" from someone else cancels that
  await svc.slots.report('GP-SIT-015', { deviceId: ME, reason: 'occupied' });
  assert.equal((await svc.slots.getByCode('GP-SIT-015')).status, 'reported');
  clock.advance(2);
  await svc.slots.report('GP-SIT-015', { deviceId: OTHER, reason: 'free' });
  s = await svc.slots.getByCode('GP-SIT-015');
  assert.equal(s.status, 'free');
  assert.equal(s.confidence, 'confirmed');

  // a slot with a running booking cannot be "confirmed free"
  const car = await addCar();
  await svc.sessions.start(ME, { slotCode: 'GP-SIT-014', vehicleId: car.id, durationMin: 60 });
  assert.equal((await svc.slots.report('GP-SIT-014', { deviceId: OTHER, reason: 'free' })).counted, false);
  assert.equal((await svc.slots.getByCode('GP-SIT-014')).confidence, null);
});

test('community: someone leaving confirms the slot is free', async () => {
  const car = await addCar();
  const started = await svc.sessions.start(ME, { slotCode: 'GP-SIT-014', vehicleId: car.id, durationMin: 30 });
  clock.advance(10);
  await svc.sessions.end(ME, started.id);
  assert.equal((await svc.slots.getByCode('GP-SIT-014')).confidence, 'confirmed');
});

test('community photos: wait for approval, are limited per phone, and only then show to drivers', async () => {
  repos = createFakeRepos({ lanes: [{ id: 'L-SIT-3', areaId: 'sitabuldi', name: 'Lane 3', kind: 'public', lat: 1, lng: 1 }] });
  svc = createServices(repos, clock);

  await assert.rejects(svc.surveys.suggestPhoto('L-SIT-3', ME, { kind: 'other', dataUrl: 'data:text/html;base64,PGI+' }), { code: 'PHOTO_INVALID' });
  const r = await svc.surveys.suggestPhoto('L-SIT-3', ME, { kind: 'other', dataUrl: TINY_JPEG });
  assert.equal(r.status, 'pending');

  // hidden from drivers, visible to the admin queue
  assert.equal((await svc.surveys.get('L-SIT-3')).photos.length, 0);
  const queue = await svc.surveys.pending();
  assert.equal(queue.length, 1);
  assert.equal(queue[0].laneName, 'Lane 3');
  await assert.rejects(svc.surveys.photo(queue[0].id), { code: 'PHOTO_NOT_FOUND' });
  assert.equal((await svc.surveys.photo(queue[0].id, { allowPending: true })).mime, 'image/jpeg');

  // one phone can only have 3 waiting
  await svc.surveys.suggestPhoto('L-SIT-3', ME, { kind: 'other', dataUrl: TINY_JPEG });
  await svc.surveys.suggestPhoto('L-SIT-3', ME, { kind: 'other', dataUrl: TINY_JPEG });
  await assert.rejects(svc.surveys.suggestPhoto('L-SIT-3', ME, { kind: 'other', dataUrl: TINY_JPEG }), { code: 'PHOTO_RATE' });
  await svc.surveys.suggestPhoto('L-SIT-3', OTHER, { kind: 'other', dataUrl: TINY_JPEG }); // someone else can

  // approve one, reject another
  await svc.surveys.approvePhoto(queue[0].id);
  assert.equal((await svc.surveys.get('L-SIT-3')).photos.length, 1);
  assert.equal((await svc.surveys.photo(queue[0].id)).mime, 'image/jpeg');
  const [next] = await svc.surveys.pending();
  await svc.surveys.deletePhoto(next.id);
  assert.equal((await svc.surveys.pending()).length, 2);
});
