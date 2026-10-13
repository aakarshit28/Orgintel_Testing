/**
 * ORGINTEL server - data store
 * The rest of the server only talks to this module. Two backends, chosen at start-up:
 *
 *  file      (default) One JSON file on disk, written atomically. No dependencies. Used when the
 *            server runs as an ordinary long-lived process on a machine with a writable disk.
 *
 *  postgres  Used when DATABASE_URL (or POSTGRES_URL) is set, which is required on serverless
 *            hosts such as Vercel where the disk is not persistent. The same document is kept in
 *            one JSONB row. Every API request runs inside withState(): the row is read at the
 *            start, and a request that changes data holds a row lock until its change is
 *            committed, so two requests can never overwrite each other.
 */
const fs = require('fs');
const path = require('path');

const DATABASE_URL = process.env.DATABASE_URL || process.env.POSTGRES_URL || '';
const MODE = DATABASE_URL ? 'postgres' : 'file';
const DATA_DIR = process.env.ORGINTEL_DATA_DIR || path.join(__dirname, '..', 'data');
const FILE = path.join(DATA_DIR, 'db.json');

const EMPTY = () => ({
  meta: { schema: 1, createdAt: new Date().toISOString() },
  users: [],        // { id, name, email, title, passwordHash, createdAt }
  sessions: [],     // { tokenHash, userId, createdAt, expiresAt }
  orgs: [],         // organisation record: client-visible fields + members + automation
  actions: [],      // corrective actions, each tagged with tenantId
  audit: [],        // hash-chained audit entries, each tagged with tenantId
  notifications: [],
  briefings: [],    // generated executive briefings
  invites: []       // { code, orgId, role, createdBy, createdAt, expiresAt, usedBy }
});

let db = EMPTY();
let timer = null;
let dirty = false;

/* ==========================================================================
   File backend
   ========================================================================== */
function load() {
  if (MODE !== 'file') return db;
  fs.mkdirSync(DATA_DIR, { recursive: true });
  if (fs.existsSync(FILE)) {
    try {
      db = { ...EMPTY(), ...JSON.parse(fs.readFileSync(FILE, 'utf8')) };
    } catch (err) {
      // Never silently discard a database that failed to parse: keep it for inspection
      const aside = `${FILE}.unreadable-${Date.now()}`;
      fs.copyFileSync(FILE, aside);
      console.error(`[store] ${FILE} could not be read (${err.message}). A copy was kept at ${aside}. Starting empty.`);
      db = EMPTY();
    }
  }
  return db;
}

function flush() {
  if (MODE !== 'file' || !dirty) return;
  dirty = false;
  const tmp = `${FILE}.tmp`;
  fs.writeFileSync(tmp, JSON.stringify(db));
  fs.renameSync(tmp, FILE);
}

/** Call after any change. File mode batches writes; postgres mode writes when the request ends. */
function save() {
  dirty = true;
  if (MODE !== 'file' || timer) return;
  timer = setTimeout(() => { timer = null; try { flush(); } catch (err) { console.error('[store] write failed:', err.message); dirty = true; } }, 150);
}

/* ==========================================================================
   Postgres backend
   ========================================================================== */
let pool = null;
let schemaReady = null;
let queue = Promise.resolve();   // one request at a time per instance, because `db` is module state

function getPool() {
  if (!pool) {
    const { Pool } = require('pg');
    const local = /@(localhost|127\.0\.0\.1)[:/]/.test(DATABASE_URL);
    pool = new Pool({ connectionString: DATABASE_URL, max: 2, ssl: local ? undefined : { rejectUnauthorized: false } });
    pool.on('error', err => console.error('[store] database connection error:', err.message));
  }
  return pool;
}

function ensureSchema(client) {
  if (!schemaReady) {
    schemaReady = (async () => {
      await client.query(`CREATE TABLE IF NOT EXISTS orgintel_state (
        id INTEGER PRIMARY KEY,
        version BIGINT NOT NULL DEFAULT 0,
        doc JSONB NOT NULL,
        updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
      )`);
      await client.query('INSERT INTO orgintel_state (id, doc) VALUES (1, $1) ON CONFLICT (id) DO NOTHING', [JSON.stringify(EMPTY())]);
    })().catch(err => { schemaReady = null; throw err; });
  }
  return schemaReady;
}

async function runWithState(write, fn) {
  const client = await getPool().connect();
  try {
    await ensureSchema(client);
    if (write) await client.query('BEGIN');
    const found = await client.query(`SELECT doc FROM orgintel_state WHERE id = 1${write ? ' FOR UPDATE' : ''}`);
    db = { ...EMPTY(), ...(found.rows[0] ? found.rows[0].doc : {}) };
    dirty = false;
    try {
      const out = await fn();
      if (write) {
        if (dirty) await client.query('UPDATE orgintel_state SET doc = $1, version = version + 1, updated_at = now() WHERE id = 1', [JSON.stringify(db)]);
        await client.query('COMMIT');
      }
      dirty = false;
      return out;
    } catch (err) {
      if (write) { try { await client.query('ROLLBACK'); } catch (e) { /* connection already gone */ } }
      throw err;
    }
  } finally {
    client.release();
  }
}

/**
 * Runs `fn` with `store.db` holding the current data.
 * `write` must be true for any request that may change data; its changes are committed before
 * this resolves, so a response is only ever sent for data that has been stored.
 */
function withState(write, fn) {
  if (MODE === 'file') return Promise.resolve().then(fn);
  const run = queue.then(() => runWithState(write, fn));
  queue = run.catch(() => {});
  return run;
}

process.on('exit', () => { try { flush(); } catch (e) { /* nothing more can be done */ } });
if (MODE === 'file') ['SIGINT', 'SIGTERM'].forEach(sig => process.on(sig, () => process.exit(0)));

module.exports = { load, save, flush, withState, MODE, get db() { return db; }, DATA_DIR };
