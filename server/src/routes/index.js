import { Router } from 'express';
import { config } from '../config.js';
import { adminRoutes } from './admin.js';
import { catalogRoutes } from './catalog.js';
import { cityRoutes } from './city.js';
import { demoRoutes } from './demo.js';
import { hostRoutes } from './host.js';
import { keeperRoutes } from './keepers.js';
import { liveRoutes } from './live.js';
import { sessionRoutes } from './sessions.js';
import { standRoutes } from './stands.js';
import { surveyRoutes } from './surveys.js';
import { vehicleRoutes } from './vehicles.js';

/** Every URL the API has. Add a new feature = add a route file here. */
export function apiRoutes(services) {
  const router = Router();

  // the server's time (it can be moved by the demo "skip ahead"), so every screen counts down the same clock
  router.get('/time', (req, res) => res.json({ now: services.clock().toISOString(), demoMode: config.demoMode }));

  router.use('/', catalogRoutes(services)); //  /api/areas  /api/lanes  /api/slots ...
  router.use('/', liveRoutes(services)); //  /api/live  /api/stream (public)
  router.use('/', surveyRoutes(services)); //  /api/lanes/:id/survey  /api/photos/:id
  router.use('/', standRoutes(services)); //  /api/stands  /api/rides (shared auto stand)
  router.use('/keeper', keeperRoutes(services)); //  /api/keeper/lanes/:id/full | open
  router.use('/vehicles', vehicleRoutes(services));
  router.use('/sessions', sessionRoutes(services));
  router.use('/host', hostRoutes(services));
  router.use('/city', cityRoutes(services));
  router.use('/admin', adminRoutes(services));
  if (config.demoMode) router.use('/demo', demoRoutes(services));
  return router;
}
