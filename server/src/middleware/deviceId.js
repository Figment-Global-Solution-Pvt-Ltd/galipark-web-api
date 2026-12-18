import { badRequest } from '../errors.js';

// There is no sign-in. Each phone or browser makes a random id once, keeps it, and sends it in the
// X-Device-Id header. Vehicles, sessions and host slots belong to that id.
// (When real accounts arrive, this one file is the only place that changes: it would read a login token instead.)

const VALID = /^[A-Za-z0-9_-]{8,64}$/;

export function requireDeviceId(req, res, next) {
  const id = req.get('X-Device-Id');
  if (!id || !VALID.test(id)) {
    return next(badRequest('DEVICE_ID_REQUIRED', 'Send your device id in the X-Device-Id header (8 to 64 letters, numbers, - or _)'));
  }
  req.deviceId = id;
  return next();
}
