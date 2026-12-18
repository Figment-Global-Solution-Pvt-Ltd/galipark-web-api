import { createApp } from './app.js';
import { clock } from './clock.js';
import { config } from './config.js';
import { createDb } from './db.js';
import { createRepositories } from './repositories/index.js';
import { createServices } from './services/index.js';

// 1. database (null when DATABASE_URL is empty)
const db = createDb();
if (db) {
  try {
    await db.query('SELECT 1');
  } catch (err) {
    console.error(`Cannot reach the database at DATABASE_URL: ${err.message}`);
    console.error('Is Postgres running (brew services start postgresql@17) and did you run `npm run db:setup`?');
    process.exit(1);
  }
}

// 2. repositories talk to the database, services hold the rules, routes speak HTTP
const services = createServices(createRepositories(db), clock);
const app = createApp(services, { databaseReady: db !== null, ping: db ? () => db.query('SELECT 1') : null });

app.listen(config.port, () => {
  console.log(`GaliPark API on http://localhost:${config.port}  (database: ${db ? 'connected' : 'not connected yet'})`);
});
