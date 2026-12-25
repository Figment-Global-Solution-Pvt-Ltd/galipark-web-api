// Turns an API error into words for the screen, in the chosen language when we have the words.

const KEY_FOR_CODE = {
  PLATE_INVALID: 'plateInvalid',
  PLATE_DUPLICATE: 'plateDuplicate',
  VEHICLE_PARKED: 'cantRemoveParked',
  SLOT_NOT_FREE: 'justTaken',
  STAND_HELD: 'standHeldNote',
};

export function errorMessage(t, err) {
  if (err?.code === 'MAX_VEHICLES') return t('maxVehicles', { n: 4 });
  if (err?.code === 'VEHICLE_TYPE_MISMATCH') return err.message; // already says "cars only" / "bikes only"
  const key = KEY_FOR_CODE[err?.code];
  return key ? t(key) : err?.message ?? 'Something went wrong';
}
