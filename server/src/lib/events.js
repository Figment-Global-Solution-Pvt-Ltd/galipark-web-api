import { EventEmitter } from 'node:events';

/**
 * "Something changed" broadcaster for the live screens (Server-Sent Events).
 * It sends no data, only a nudge: the screen then re-reads /api/slots. Nudges are merged (many changes in 250 ms = one nudge).
 * It lives in this one server's memory. With more than one server instance, a screen on another instance still catches up
 * through its slower safety poll, so nothing breaks (see docs/ARCHITECTURE.md).
 */
export const events = new EventEmitter();
events.setMaxListeners(0);

let timer = null;
let seq = 0;

export function publishChange() {
  if (timer) return;
  timer = setTimeout(() => {
    timer = null;
    seq += 1;
    events.emit('change', seq);
  }, 250);
  timer.unref?.();
}
