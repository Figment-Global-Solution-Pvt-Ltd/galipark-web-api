import { Router } from 'express';
import { validate } from '../middleware/validate.js';
import { lanesQuery, reportBody, slotCodeParam, slotsQuery } from '../schemas.js';
import { requireDeviceId } from '../middleware/deviceId.js';

/** Public read-only data: areas, lanes and slots with live status. No device id needed to look around. */
export function catalogRoutes({ slots }) {
  const router = Router();

  router.get('/areas', async (req, res) => res.json({ areas: await slots.listAreas() }));

  router.get('/lanes', validate({ query: lanesQuery }), async (req, res) => {
    res.json({ lanes: await slots.listLanes(req.valid.query) });
  });

  router.get('/slots', validate({ query: slotsQuery }), async (req, res) => {
    res.json({ slots: await slots.list(req.valid.query) });
  });

  // what the QR sticker opens
  router.get('/slots/:code', validate({ params: slotCodeParam }), async (req, res) => {
    res.json({ slot: await slots.getByCode(req.valid.params.code) });
  });

  router.post('/slots/:code/reports', requireDeviceId, validate({ params: slotCodeParam, body: reportBody }), async (req, res) => {
    const result = await slots.report(req.valid.params.code, { deviceId: req.deviceId, reason: req.valid.body.reason });
    res.status(201).json(result);
  });

  return router;
}
