import { createDemoRepository } from './demo.js';
import { createCatalogRepository } from './catalog.js';
import { createHoldsRepository } from './holds.js';
import { createReportsRepository } from './reports.js';
import { createSessionsRepository } from './sessions.js';
import { createSlotsRepository } from './slots.js';
import { createStandsRepository } from './stands.js';
import { createSurveysRepository } from './surveys.js';
import { createVehiclesRepository } from './vehicles.js';
import { databaseNotReady } from '../errors.js';

/**
 * Builds every repository on top of the Postgres pool.
 * With no database (db is null) every method answers 503 DATABASE_NOT_READY, so the server can still start.
 */
export function createRepositories(db = null) {
  const repos = {
    catalog: createCatalogRepository(db ?? unavailable),
    slots: createSlotsRepository(db ?? unavailable),
    vehicles: createVehiclesRepository(db ?? unavailable),
    sessions: createSessionsRepository(db ?? unavailable),
    holds: createHoldsRepository(db ?? unavailable),
    reports: createReportsRepository(db ?? unavailable),
    surveys: createSurveysRepository(db ?? unavailable),
    stands: createStandsRepository(db ?? unavailable),
    demo: createDemoRepository(db ?? unavailable),
  };
  return repos;
}

// stands in for the pool when there is none: any query becomes a clean 503
const unavailable = { query: async () => { throw databaseNotReady('no DATABASE_URL set'); } };
