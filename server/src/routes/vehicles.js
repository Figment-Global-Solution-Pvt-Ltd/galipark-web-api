import { Router } from 'express';
import { requireDeviceId } from '../middleware/deviceId.js';
import { validate } from '../middleware/validate.js';
import { addVehicleBody, idParam } from '../schemas.js';

export function vehicleRoutes({ vehicles }) {
  const router = Router();
  router.use(requireDeviceId);

  router.get('/', async (req, res) => res.json({ vehicles: await vehicles.list(req.deviceId) }));

  router.post('/', validate({ body: addVehicleBody }), async (req, res) => {
    res.status(201).json({ vehicle: await vehicles.add(req.deviceId, req.valid.body) });
  });

  router.delete('/:id', validate({ params: idParam }), async (req, res) => {
    await vehicles.remove(req.deviceId, req.valid.params.id);
    res.status(204).end();
  });

  return router;
}
