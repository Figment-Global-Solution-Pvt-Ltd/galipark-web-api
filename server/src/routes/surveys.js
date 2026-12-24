import { Router } from 'express';
import { validate } from '../middleware/validate.js';
import { laneIdParam } from '../schemas.js';

/** Public: the field survey of a lane and its pictures. Everyone can look, only the admin portal can change them. */
export function surveyRoutes({ surveys }) {
  const router = Router();

  router.get('/lanes/:id/survey', validate({ params: laneIdParam }), async (req, res) => res.json(await surveys.get(req.valid.params.id)));

  router.get('/photos/:id', async (req, res) => {
    const photo = await surveys.photo(req.params.id);
    res.set('Content-Type', photo.mime);
    res.set('Cache-Control', 'public, max-age=86400, immutable'); // a photo never changes, a new one gets a new id
    res.set('Cross-Origin-Resource-Policy', 'cross-origin'); // the website lives on another domain than the API
    res.send(photo.bytes);
  });

  return router;
}
