import { Router } from 'express';
import { requireAdmin } from '../middleware/adminAuth.js';

export function cityRoutes({ city }) {
  const router = Router();
  router.use(requireAdmin);
  router.get('/overview', async (req, res) => res.json(await city.overview()));
  router.get('/impact', async (req, res) => res.json(await city.impact()));
  return router;
}
