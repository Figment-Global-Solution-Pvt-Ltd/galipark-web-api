import { Router } from 'express';
import { requireAdmin } from '../middleware/adminAuth.js';
import { validate } from '../middleware/validate.js';
import { adminAreaBody, adminLaneBody, adminSlotBody, adminSlotPatch, laneIdParam, photoBody, slotCodeParam, standBody, surveyBody } from '../schemas.js';

/** Everything the admin portal needs. All routes need the admin key. */
export function adminRoutes({ admin, city, surveys, keepers, stands }) {
  const router = Router();
  router.use(requireAdmin);

  router.get('/check', (req, res) => res.json({ ok: true })); // the portal's login screen uses this to test the key
  router.get('/overview', async (req, res) => res.json(await city.overview()));
  router.get('/slots', async (req, res) => res.json({ slots: await admin.listSlots() }));

  router.post('/areas', validate({ body: adminAreaBody }), async (req, res) => res.status(201).json({ area: await admin.createArea(req.valid.body) }));
  router.post('/lanes', validate({ body: adminLaneBody }), async (req, res) => res.status(201).json({ lane: await admin.createLane(req.valid.body) }));
  router.post('/slots', validate({ body: adminSlotBody }), async (req, res) => res.status(201).json({ slot: await admin.createSlot(req.valid.body) }));

  router.patch('/slots/:code', validate({ params: slotCodeParam, body: adminSlotPatch }), async (req, res) => {
    res.json({ slot: await admin.updateSlot(req.valid.params.code, req.valid.body) });
  });
  router.delete('/slots/:code', validate({ params: slotCodeParam }), async (req, res) => {
    await admin.deleteSlot(req.valid.params.code);
    res.status(204).end();
  });

  // keeper PINs for the shopkeeper "lane full" button
  router.get('/keepers', async (req, res) => res.json({ lanesWithPin: await keepers.lanesWithPin() }));
  router.post('/lanes/:id/keeper-pin', validate({ params: laneIdParam }), async (req, res) => res.status(201).json(await keepers.issuePin(req.valid.params.id)));

  // shared auto stand: the written arrangement for a lane
  router.put('/lanes/:id/stand', validate({ params: laneIdParam, body: standBody }), async (req, res) => {
    res.json(await stands.save(req.valid.params.id, req.valid.body));
  });
  router.delete('/lanes/:id/stand', validate({ params: laneIdParam }), async (req, res) => {
    await stands.remove(req.valid.params.id);
    res.status(204).end();
  });

  // field survey
  router.put('/lanes/:id/survey', validate({ params: laneIdParam, body: surveyBody }), async (req, res) => {
    res.json(await surveys.save(req.valid.params.id, req.valid.body));
  });
  router.post('/lanes/:id/photos', validate({ params: laneIdParam, body: photoBody }), async (req, res) => {
    res.status(201).json({ photo: await surveys.addPhoto(req.valid.params.id, req.valid.body) });
  });
  // photos suggested by local people
  router.get('/photos/pending', async (req, res) => res.json({ photos: await surveys.pending() }));
  router.get('/photos/:id/raw', async (req, res) => {
    const photo = await surveys.photo(req.params.id, { allowPending: true });
    res.set({ 'Content-Type': photo.mime, 'Cache-Control': 'no-store', 'Cross-Origin-Resource-Policy': 'cross-origin' });
    res.send(photo.bytes);
  });
  router.post('/photos/:id/approve', async (req, res) => res.json({ photo: await surveys.approvePhoto(req.params.id) }));
  router.delete('/photos/:id', async (req, res) => {
    await surveys.deletePhoto(req.params.id);
    res.status(204).end();
  });

  return router;
}
