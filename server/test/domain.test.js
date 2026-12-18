import assert from 'node:assert/strict';
import { test } from 'node:test';
import { calcFee } from '../src/lib/fee.js';
import { isValidPlate, maskPlate, normalizePlate } from '../src/lib/plate.js';
import { slotState } from '../src/lib/slotState.js';

const at = (min) => new Date(Date.parse('2026-12-19T10:00:00Z') + min * 60000);
const slot = { active: true };
const session = { endsAt: at(60) };

test('slot is free with no session', () => assert.equal(slotState(slot, undefined, at(0)).status, 'free'));
test('occupied until the time ends', () => assert.equal(slotState(slot, session, at(59)).status, 'occupied'));
test('frees soon during the 10 minute grace period', () => assert.equal(slotState(slot, session, at(65)).status, 'soon'));
test('time over after the grace period', () => assert.equal(slotState(slot, session, at(71)).status, 'over'));
test('paused wins over everything', () => assert.equal(slotState({ active: false }, session, at(0)).status, 'paused'));
test('a fresh report makes a free slot busy, an old one does not', () => {
  assert.equal(slotState(slot, undefined, at(0), at(10)).status, 'reported');
  assert.equal(slotState(slot, undefined, at(20), at(10)).status, 'free');
});

test('fees', () => {
  assert.equal(calcFee(0, 120), 0);
  assert.equal(calcFee(20, 60), 20);
  assert.equal(calcFee(20, 1), 1); // at least one rupee
  assert.equal(calcFee(20, 90), 30);
});

test('plates', () => {
  assert.equal(normalizePlate('mh 31-ab 1234'), 'MH31AB1234');
  assert.ok(isValidPlate('MH31AB1234'));
  assert.ok(isValidPlate('22BH1234AA'));
  assert.ok(!isValidPlate('HELLO'));
  assert.equal(maskPlate('MH31AB1234'), 'MH 31 •• 1234');
});
