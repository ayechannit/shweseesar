// API request timing log, stored in the api_request_logs table for later analysis.
//
// For every /api request it records: method, route pattern, path, status, total duration,
// how many DB queries ran and how long they took in total, and the user id.
// Query strings and request bodies are never stored (they can contain patient data).
//
// Rows are buffered in memory and written in one multi-row INSERT every few seconds, so
// logging does not add an extra DB round trip to each request. If the process crashes,
// at most the last FLUSH_INTERVAL_MS of rows are lost.
//
// Env:
//   API_LOG_DB=false     turn off writing to the database (console [SLOW] warnings stay on)
//   SLOW_REQUEST_MS=1000 threshold for the console [SLOW] warning

const { AsyncLocalStorage } = require('async_hooks');

const als = new AsyncLocalStorage();

const FLUSH_INTERVAL_MS = 10000;
const FLUSH_AT_ROWS = 100;
const MAX_BUFFERED_ROWS = 5000; // drop oldest rows if the DB is unreachable for a long time
const SLOW_REQUEST_MS = parseInt(process.env.SLOW_REQUEST_MS) || 1000;
const DB_LOGGING = process.env.API_LOG_DB !== 'false';

const CREATE_TABLE_SQL = `
  CREATE TABLE IF NOT EXISTS api_request_logs (
    id BIGSERIAL PRIMARY KEY,
    created_at TIMESTAMPTZ NOT NULL,
    method VARCHAR(10) NOT NULL,
    route TEXT,
    path TEXT NOT NULL,
    status SMALLINT,
    duration_ms INTEGER NOT NULL,
    db_query_count INTEGER NOT NULL DEFAULT 0,
    db_time_ms INTEGER NOT NULL DEFAULT 0,
    user_id INTEGER
  );
  CREATE INDEX IF NOT EXISTS idx_api_request_logs_created_at ON api_request_logs (created_at);
  CREATE INDEX IF NOT EXISTS idx_api_request_logs_route ON api_request_logs (route, created_at);
`;

const COLUMNS = ['created_at', 'method', 'route', 'path', 'status', 'duration_ms', 'db_query_count', 'db_time_ms', 'user_id'];

let pool = null;
let tableReady = false;
let buffer = [];
let flushing = false;
let lastErrorLoggedAt = 0;

const msSince = (start) => Number(process.hrtime.bigint() - start) / 1e6;

// Wrap one pg client's query() so every query run during a request is counted and timed.
// Supports both the promise form and the callback form (pool.query uses the callback form internally).
const instrumentClient = (client) => {
  if (client.__timedQuery) return;
  client.__timedQuery = true;
  const originalQuery = client.query.bind(client);

  client.query = (...args) => {
    const store = als.getStore();
    if (!store) return originalQuery(...args);

    const start = process.hrtime.bigint();
    const done = () => {
      store.dbQueryCount += 1;
      store.dbTimeMs += msSince(start);
    };

    const last = args[args.length - 1];
    if (typeof last === 'function') {
      args[args.length - 1] = (...cbArgs) => { done(); return last(...cbArgs); };
      return originalQuery(...args);
    }

    const result = originalQuery(...args);
    if (result && typeof result.then === 'function') {
      return result.then(
        (value) => { done(); return value; },
        (err) => { done(); throw err; }
      );
    }
    return result;
  };
};

const reportError = (msg, err) => {
  // Avoid flooding the logs if the DB is down: at most one message per minute
  if (Date.now() - lastErrorLoggedAt > 60000) {
    lastErrorLoggedAt = Date.now();
    console.warn(`[API LOG] ${msg}:`, err.message);
  }
};

const flush = async () => {
  if (!pool || !tableReady || flushing || buffer.length === 0) return;
  flushing = true;
  const rows = buffer;
  buffer = [];
  try {
    const params = [];
    const values = rows.map((row) => {
      const placeholders = COLUMNS.map((col) => {
        params.push(row[col]);
        return `$${params.length}`;
      });
      return `(${placeholders.join(', ')})`;
    });
    await pool.query(`INSERT INTO api_request_logs (${COLUMNS.join(', ')}) VALUES ${values.join(', ')}`, params);
  } catch (err) {
    // Put the rows back (bounded) so a short DB outage does not lose them
    buffer = rows.concat(buffer).slice(-MAX_BUFFERED_ROWS);
    reportError('failed to write request logs', err);
  } finally {
    flushing = false;
  }
};

// Run outside any request context so the INSERT is not counted against a request
const flushDetached = () => als.exit(() => { flush(); });

// Call once at startup with the pg Pool.
const init = async (pgPool) => {
  pool = pgPool;
  // Instrument every physical connection the pool opens (covers pool.query and pool.connect clients)
  pool.on('connect', instrumentClient);

  if (!DB_LOGGING) {
    console.log('[API LOG] database logging disabled (API_LOG_DB=false)');
    return;
  }
  try {
    await als.exit(() => pool.query(CREATE_TABLE_SQL));
    tableReady = true;
    const timer = setInterval(flushDetached, FLUSH_INTERVAL_MS);
    timer.unref();
  } catch (err) {
    console.warn('[API LOG] could not create api_request_logs table, DB logging is off:', err.message);
  }
};

// Express middleware: mount with app.use('/api', middleware) before the body parser.
const middleware = (req, res, next) => {
  const start = process.hrtime.bigint();
  const startedAt = new Date();
  const store = { dbQueryCount: 0, dbTimeMs: 0 };

  res.on('finish', () => {
    const durationMs = msSince(start);
    const path = (req.originalUrl || req.url).split('?')[0];
    // Route pattern (e.g. /api/billing/vouchers/:id) groups requests for analysis
    const route = req.route && req.route.path ? req.route.path : null;

    if (durationMs >= SLOW_REQUEST_MS) {
      console.warn(`[SLOW] ${req.method} ${path} ${res.statusCode} ${durationMs.toFixed(0)}ms (${store.dbQueryCount} queries, ${store.dbTimeMs.toFixed(0)}ms in DB)`);
    }

    if (!DB_LOGGING || !tableReady) return;
    buffer.push({
      created_at: startedAt,
      method: req.method,
      route,
      path,
      status: res.statusCode,
      duration_ms: Math.round(durationMs),
      db_query_count: store.dbQueryCount,
      db_time_ms: Math.round(store.dbTimeMs),
      user_id: req.user && Number.isInteger(req.user.id) ? req.user.id : null,
    });
    if (buffer.length > MAX_BUFFERED_ROWS) buffer = buffer.slice(-MAX_BUFFERED_ROWS);
    if (buffer.length >= FLUSH_AT_ROWS) flushDetached();
  });

  als.run(store, next);
};

module.exports = { init, middleware, flush, CREATE_TABLE_SQL };
