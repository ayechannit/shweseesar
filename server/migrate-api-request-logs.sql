-- API request timing log (written by server/requestLog.js).
-- The server creates this table automatically on startup; this file is for reference / manual setup.

CREATE TABLE IF NOT EXISTS api_request_logs (
    id BIGSERIAL PRIMARY KEY,
    created_at TIMESTAMPTZ NOT NULL,      -- when the request started
    method VARCHAR(10) NOT NULL,
    route TEXT,                           -- route pattern, e.g. /api/billing/vouchers/:id (NULL if no route matched)
    path TEXT NOT NULL,                   -- actual path, without query string
    status SMALLINT,
    duration_ms INTEGER NOT NULL,         -- total server time
    db_query_count INTEGER NOT NULL DEFAULT 0,
    db_time_ms INTEGER NOT NULL DEFAULT 0, -- time spent waiting on the database
    user_id INTEGER
);
CREATE INDEX IF NOT EXISTS idx_api_request_logs_created_at ON api_request_logs (created_at);
CREATE INDEX IF NOT EXISTS idx_api_request_logs_route ON api_request_logs (route, created_at);

-- ---------------------------------------------------------------------------
-- Analysis queries
-- ---------------------------------------------------------------------------

-- 1. Slowest endpoints over the last 7 days
-- SELECT method, route, COUNT(*) AS requests,
--        ROUND(AVG(duration_ms)) AS avg_ms,
--        PERCENTILE_CONT(0.95) WITHIN GROUP (ORDER BY duration_ms) AS p95_ms,
--        MAX(duration_ms) AS max_ms,
--        ROUND(AVG(db_query_count), 1) AS avg_queries,
--        ROUND(AVG(db_time_ms)) AS avg_db_ms
-- FROM api_request_logs
-- WHERE created_at >= NOW() - INTERVAL '7 days'
-- GROUP BY method, route
-- ORDER BY avg_ms DESC
-- LIMIT 20;

-- 2. Saves only (vouchers and purchases): is the time in the DB, and how many round trips?
-- SELECT method, route, COUNT(*) AS saves,
--        ROUND(AVG(duration_ms)) AS avg_ms,
--        ROUND(AVG(db_query_count), 1) AS avg_queries,
--        ROUND(AVG(db_time_ms::numeric / NULLIF(db_query_count, 0)), 1) AS avg_ms_per_query
-- FROM api_request_logs
-- WHERE method IN ('POST', 'PUT')
--   AND route IN ('/api/billing/vouchers', '/api/billing/vouchers/:id', '/api/purchases', '/api/purchases/:id')
-- GROUP BY method, route;

-- 3. Average time by hour of day (Myanmar time) to spot busy-hour slowdowns
-- SELECT EXTRACT(HOUR FROM created_at AT TIME ZONE 'Asia/Yangon') AS hour,
--        COUNT(*) AS requests, ROUND(AVG(duration_ms)) AS avg_ms
-- FROM api_request_logs
-- WHERE created_at >= NOW() - INTERVAL '7 days'
-- GROUP BY 1 ORDER BY 1;

-- 4. Housekeeping: remove logs older than 90 days (run manually when needed)
-- DELETE FROM api_request_logs WHERE created_at < NOW() - INTERVAL '90 days';
