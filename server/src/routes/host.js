import { Router } from 'express';
import { requireDeviceId } from '../middleware/deviceId.js';
import { validate } from '../middleware/validate.js';
import { createHostSlotBody, slotCodeParam, updateHostSlotBody } from '../schemas.js';

export function hostRoutes({ host }) {
  const router = Router();
  router.use(requireDeviceId);

  router.get('/dashboard', async (req, res) => res.json(await host.dashboard(req.deviceId)));
  router.get('/slots', async (req, res) => res.json({ slots: await host.listSlots(req.deviceId) }));

  router.post('/slots', validate({ body: createHostSlotBody }), async (req, res) => {
    res.status(201).json({ slot: await host.createSlot(req.deviceId, req.valid.body) });
  });

  router.patch('/slots/:code', validate({ params: slotCodeParam, body: updateHostSlotBody }), async (req, res) => {
    res.json({ slot: await host.updateSlot(req.deviceId, req.valid.params.code, req.valid.body) });
  });

  return router;
}
