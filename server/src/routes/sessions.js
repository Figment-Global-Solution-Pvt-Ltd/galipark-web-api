import { Router } from 'express';
import { requireDeviceId } from '../middleware/deviceId.js';
import { validate } from '../middleware/validate.js';
import { extendBody, idParam, sessionsQuery, startSessionBody } from '../schemas.js';

export function sessionRoutes({ sessions }) {
  const router = Router();
  router.use(requireDeviceId);

  router.get('/', validate({ query: sessionsQuery }), async (req, res) => {
    res.json({ sessions: await sessions.list(req.deviceId, req.valid.query.status) });
  });

  router.post('/', validate({ body: startSessionBody }), async (req, res) => {
    res.status(201).json({ session: await sessions.start(req.deviceId, req.valid.body) });
  });

  router.get('/:id', validate({ params: idParam }), async (req, res) => {
    res.json({ session: await sessions.get(req.deviceId, req.valid.params.id) });
  });

  router.post('/:id/extend', validate({ params: idParam, body: extendBody }), async (req, res) => {
    res.json({ session: await sessions.extend(req.deviceId, req.valid.params.id, req.valid.body.addMin) });
  });

  router.post('/:id/end', validate({ params: idParam }), async (req, res) => {
    res.json({ session: await sessions.end(req.deviceId, req.valid.params.id) });
  });

  router.post('/:id/pay', validate({ params: idParam }), async (req, res) => {
    res.json({ session: await sessions.markPaid(req.deviceId, req.valid.params.id) });
  });

  return router;
}
