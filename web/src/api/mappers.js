// The server sends dates as ISO text and calls the slot id "code". The screens use milliseconds and "id".
// Everything is converted here, once, so no page has to think about it.

const ms = (iso) => (iso ? Date.parse(iso) : null);

/** A session as sent by the server -> the shape the screens use. */
export function mapSession(s) {
  return { ...s, slotId: s.slotCode, startedAt: ms(s.startedAt), endsAt: ms(s.endsAt), endedAt: ms(s.endedAt) };
}

/** A booking row on the host dashboard (masked number). */
export function mapBooking(b) {
  return { ...b, slotId: b.slotCode, startedAt: ms(b.startedAt), endsAt: ms(b.endsAt) };
}

/** A slot with live status. `session` is the vehicle parked there (masked number) or null. */
export function mapSlot(s) {
  return {
    ...s,
    id: s.code,
    until: ms(s.until),
    updatedAt: ms(s.updatedAt),
    confirmedAt: ms(s.confirmedAt),
    fullBy: s.fullBy ?? null,
    session: s.session ? { ...s.session, startedAt: ms(s.session.startedAt), endsAt: ms(s.session.endsAt) } : null,
  };
}
