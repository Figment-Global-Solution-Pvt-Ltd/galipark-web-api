import { Router } from 'express';
import { requireDeviceId } from '../middleware/deviceId.js';
import { validate } from '../middleware/validate.js';
import { skipTimeBody } from '../schemas.js';

/** Demo tools. Only mounted when DEMO_MODE=true. */
export function demoRoutes({ demo }) {
  const router = Router();
  router.post('/other-parks', async (req, res) => res.json(await demo.otherParks()));
  router.post('/other-leaves', async (req, res) => res.json(await demo.otherLeaves()));
  router.post('/rush-hour', async (req, res) => res.json(await demo.rushHour()));
  router.post('/skip-time', validate({ body: skipTimeBody }), async (req, res) => res.json(await demo.skipTime(req.valid.body.minutes)));
  router.post('/reset', requireDeviceId, async (req, res) => res.json(await demo.reset(req.deviceId)));
  return router;
}
