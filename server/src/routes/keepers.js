import { Router } from 'express';
import { requireDeviceId } from '../middleware/deviceId.js';
import { validate } from '../middleware/validate.js';
import { keeperBody, laneIdParam } from '../schemas.js';

/** The shopkeeper's "lane full" button. No account: the lane's 6-digit PIN is the key. */
export function keeperRoutes({ keepers }) {
  const router = Router();
  router.post('/lanes/:id/full', requireDeviceId, validate({ params: laneIdParam, body: keeperBody }), async (req, res) => {
    res.json(await keepers.markFull(req.valid.params.id, req.deviceId, req.valid.body));
  });
  router.post('/lanes/:id/open', requireDeviceId, validate({ params: laneIdParam, body: keeperBody.pick({ pin: true }) }), async (req, res) => {
    res.json(await keepers.reopen(req.valid.params.id, req.deviceId, req.valid.body));
  });
  return router;
}
