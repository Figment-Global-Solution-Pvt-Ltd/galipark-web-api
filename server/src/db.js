import pg from 'pg';
import { config } from './config.js';

/**
 * The Postgres connection pool, or null when DATABASE_URL is empty
 * (then the server still starts and data endpoints answer 503 DATABASE_NOT_READY).
 */
export function createDb() {
  if (!config.databaseUrl) return null;
  return new pg.Pool({ connectionString: config.databaseUrl, max: 10 });
}

/** Postgres error code for "unique index violated". */
export const UNIQUE_VIOLATION = '23505';
