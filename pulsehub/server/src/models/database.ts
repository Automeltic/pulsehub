import pg from 'pg';
import { config } from '../config/index.js';

const { Pool } = pg;

export const pool = new Pool({
  host: config.database.host,
  port: config.database.port,
  database: config.database.name,
  user: config.database.user,
  password: config.database.password,
  max: 20,
  idleTimeoutMillis: 30000,
  connectionTimeoutMillis: 2000,
});

export async function initializeDatabase(): Promise<void> {
  const client = await pool.connect();
  try {
    await client.query(`
      CREATE EXTENSION IF NOT EXISTS "pgcrypto";

      CREATE TABLE IF NOT EXISTS users (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        email VARCHAR(255) UNIQUE NOT NULL,
        password_hash VARCHAR(255) NOT NULL,
        role VARCHAR(20) DEFAULT 'viewer',
        created_at TIMESTAMPTZ DEFAULT NOW()
      );

      CREATE TABLE IF NOT EXISTS data_sources (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        name VARCHAR(100) NOT NULL,
        type VARCHAR(50) NOT NULL,
        config JSONB NOT NULL,
        enabled BOOLEAN DEFAULT TRUE,
        created_at TIMESTAMPTZ DEFAULT NOW()
      );

      CREATE TABLE IF NOT EXISTS services (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        name VARCHAR(255) NOT NULL,
        data_source_id UUID REFERENCES data_sources(id) ON DELETE CASCADE,
        metadata JSONB,
        UNIQUE(name, data_source_id)
      );

      CREATE TABLE IF NOT EXISTS metrics (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        service_id UUID REFERENCES services(id) ON DELETE CASCADE,
        name VARCHAR(255) NOT NULL,
        unit VARCHAR(50),
        type VARCHAR(20) DEFAULT 'gauge',
        labels JSONB,
        UNIQUE(service_id, name)
      );

      CREATE TABLE IF NOT EXISTS metric_data (
        time TIMESTAMPTZ NOT NULL,
        metric_id UUID NOT NULL REFERENCES metrics(id) ON DELETE CASCADE,
        value DOUBLE PRECISION NOT NULL,
        labels JSONB
      );

      CREATE INDEX IF NOT EXISTS idx_metric_data_metric_id_time ON metric_data(metric_id, time DESC);

      CREATE TABLE IF NOT EXISTS logs (
        time TIMESTAMPTZ NOT NULL,
        service_id UUID REFERENCES services(id) ON DELETE CASCADE,
        level VARCHAR(20) DEFAULT 'info',
        message TEXT NOT NULL,
        metadata JSONB
      );

      CREATE INDEX IF NOT EXISTS idx_logs_service_id_time ON logs(service_id, time DESC);

      CREATE TABLE IF NOT EXISTS spans (
        time TIMESTAMPTZ NOT NULL,
        trace_id VARCHAR(64) NOT NULL,
        span_id VARCHAR(64) NOT NULL,
        parent_span_id VARCHAR(64),
        service_id UUID REFERENCES services(id) ON DELETE CASCADE,
        operation_name VARCHAR(255),
        duration_ms DOUBLE PRECISION,
        tags JSONB,
        PRIMARY KEY(time, trace_id, span_id)
      );

      CREATE INDEX IF NOT EXISTS idx_spans_trace_id_time ON spans(trace_id, time);

      CREATE TABLE IF NOT EXISTS alert_rules (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        user_id UUID REFERENCES users(id) ON DELETE CASCADE,
        name VARCHAR(255) NOT NULL,
        description TEXT,
        metric_id UUID REFERENCES metrics(id) ON DELETE CASCADE,
        condition JSONB NOT NULL,
        severity VARCHAR(20) DEFAULT 'warning',
        enabled BOOLEAN DEFAULT TRUE,
        created_at TIMESTAMPTZ DEFAULT NOW()
      );

      CREATE TABLE IF NOT EXISTS alert_events (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        rule_id UUID REFERENCES alert_rules(id) ON DELETE CASCADE,
        triggered_at TIMESTAMPTZ DEFAULT NOW(),
        resolved_at TIMESTAMPTZ,
        value DOUBLE PRECISION,
        message TEXT
      );

      CREATE INDEX IF NOT EXISTS idx_alert_events_rule_id_triggered ON alert_events(rule_id, triggered_at DESC);

      CREATE TABLE IF NOT EXISTS dashboards (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        user_id UUID REFERENCES users(id) ON DELETE CASCADE,
        name VARCHAR(255) NOT NULL,
        layout JSONB,
        created_at TIMESTAMPTZ DEFAULT NOW()
      );

      CREATE TABLE IF NOT EXISTS dashboard_panels (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        dashboard_id UUID REFERENCES dashboards(id) ON DELETE CASCADE,
        metric_id UUID REFERENCES metrics(id) ON DELETE CASCADE,
        chart_type VARCHAR(50) DEFAULT 'line',
        position JSONB,
        options JSONB
      );
    `);
  } finally {
    client.release();
  }
}

export async function query<T>(text: string, params?: unknown[]): Promise<T[]> {
  const result = await pool.query(text, params);
  return result.rows as T[];
}

export async function queryOne<T>(text: string, params?: unknown[]): Promise<T | null> {
  const result = await pool.query(text, params);
  return result.rows[0] as T | null;
}
