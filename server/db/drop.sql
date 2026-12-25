-- Used only by `npm run db:reset` (local development). Deletes every GaliPark table.
DROP TABLE IF EXISTS ride_requests, stand_autos, lane_stands, reports, sessions, vehicles, slots, lanes, areas CASCADE;
