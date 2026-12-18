-- Used only by `npm run db:reset` (local development). Deletes every GaliPark table.
DROP TABLE IF EXISTS reports, sessions, vehicles, slots, lanes, areas CASCADE;
