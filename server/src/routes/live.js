import { Router } from 'express';
import { events } from '../lib/events.js';

const MAX_STREAMS = 1000;
const HEARTBEAT_MS = 20 * 1000;
let open = 0;

/** Public, no sign-in: the live stream, and the "live city" numbers anyone can look at. */
export function liveRoutes({ city }) {
  const router = Router();

  router.get('/live', async (req, res) => res.json(await city.live()));

  /** GET /api/stream: stays open; sends "event: change" whenever anyone parks, leaves or reports. */
  router.get('/stream', (req, res) => {
    if (open >= MAX_STREAMS) return res.status(503).json({ error: { code: 'BUSY', message: 'Too many live connections. Try again soon.' } });
    open += 1;
    res.set({ 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-cache, no-transform', Connection: 'keep-alive', 'X-Accel-Buffering': 'no' });
    res.flushHeaders();
    res.write('retry: 3000\n\nevent: hello\ndata: {}\n\n');

    const onChange = (seq) => res.write(`id: ${seq}\nevent: change\ndata: {}\n\n`);
    events.on('change', onChange);
    const beat = setInterval(() => res.write(': ping\n\n'), HEARTBEAT_MS);

    req.on('close', () => {
      clearInterval(beat);
      events.off('change', onChange);
      open -= 1;
    });
  });

  return router;
}
