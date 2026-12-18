import { timingSafeEqual } from 'node:crypto';
import { config } from '../config.js';
import { unauthorized } from '../errors.js';

/** Protects the city view with the key in ADMIN_KEY (sent as X-Admin-Key). If ADMIN_KEY is empty, it is open (local work). */
export function requireAdmin(req, res, next) {
  if (!config.adminKey) return next();
  const sent = Buffer.from(req.get('X-Admin-Key') ?? '');
  const wanted = Buffer.from(config.adminKey);
  if (sent.length !== wanted.length || !timingSafeEqual(sent, wanted)) {
    return next(unauthorized('ADMIN_KEY_REQUIRED', 'This is the city view. An admin key is required.'));
  }
  return next();
}
