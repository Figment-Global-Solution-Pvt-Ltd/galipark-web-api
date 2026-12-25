import { Router } from 'express';
import { requireDeviceId } from '../middleware/deviceId.js';
import { validate } from '../middleware/validate.js';
import { laneIdParam, rideBody, rideQuery, rideTakeParam, standAutoBody, standTakeBody } from '../schemas.js';

/** Shared auto stands: anyone can look, the lane PIN is needed to change which autos are there. */
export function standRoutes({ stands }) {
  const router = Router();

  router.get('/stands', async (req, res) => res.json({ stands: await stands.list() }));
  router.get('/stands/:id', validate({ params: laneIdParam }), async (req, res) => res.json(await stands.get(req.valid.params.id)));

  router.post('/stands/:id/autos', requireDeviceId, validate({ params: laneIdParam, body: standAutoBody }), async (req, res) => {
    res.json(await stands.setAuto(req.valid.params.id, req.deviceId, req.valid.body));
  });
  router.post('/stands/:id/rides/:rideId/take', requireDeviceId, validate({ params: rideTakeParam, body: standTakeBody }), async (req, res) => {
    res.json(await stands.takeRide(req.valid.params.id, req.valid.params.rideId, req.deviceId, req.valid.body));
  });

  router.get('/rides', requireDeviceId, validate({ query: rideQuery }), async (req, res) => res.json(await stands.rideFor(req.deviceId, req.valid.query.sessionId)));
  router.post('/rides', requireDeviceId, validate({ body: rideBody }), async (req, res) => {
    res.status(201).json(await stands.askRide(req.deviceId, req.valid.body.sessionId));
  });

  return router;
}
