export interface User {
  id: string;
  email: string;
  passwordHash: string;
  role: 'admin' | 'viewer';
  createdAt: Date;
}

export interface DataSource {
  id: string;
  name: string;
  type: 'prometheus' | 'elasticsearch' | 'jaeger' | 'custom';
  config: Record<string, unknown>;
  enabled: boolean;
  createdAt: Date;
}

export interface Service {
  id: string;
  name: string;
  dataSourceId: string;
  metadata: Record<string, unknown>;
}

export interface Metric {
  id: string;
  serviceId: string;
  name: string;
  unit: string;
  type: 'gauge' | 'counter' | 'histogram';
  labels: Record<string, string>;
}

export interface MetricDataPoint {
  time: Date;
  metricId: string;
  value: number;
  labels: Record<string, string>;
}

export interface LogEntry {
  time: Date;
  serviceId: string;
  level: 'debug' | 'info' | 'warn' | 'error';
  message: string;
  metadata: Record<string, unknown>;
}

export interface Span {
  time: Date;
  traceId: string;
  spanId: string;
  parentSpanId: string | null;
  serviceId: string;
  operationName: string;
  durationMs: number;
  tags: Record<string, string>;
}

export interface AlertRule {
  id: string;
  userId: string;
  name: string;
  description: string;
  metricId: string;
  condition: AlertCondition;
  severity: 'info' | 'warning' | 'critical';
  enabled: boolean;
  createdAt: Date;
}

export interface AlertCondition {
  type: 'threshold' | 'anomaly';
  operator: 'gt' | 'lt' | 'eq' | 'gte' | 'lte';
  value: number;
}

export interface AlertEvent {
  id: string;
  ruleId: string;
  triggeredAt: Date;
  resolvedAt: Date | null;
  value: number;
  message: string;
}

export interface Dashboard {
  id: string;
  userId: string;
  name: string;
  layout: DashboardLayout;
  createdAt: Date;
}

export interface DashboardLayout {
  columns: number;
  panels: DashboardPanel[];
}

export interface DashboardPanel {
  id: string;
  metricId: string;
  chartType: 'line' | 'bar' | 'area' | 'gauge' | 'heatmap';
  position: { x: number; y: number; w: number; h: number };
  options: Record<string, unknown>;
}

export interface DataSourcePlugin {
  name: string;
  version: string;
  initialize(config: Record<string, unknown>): Promise<void>;
  getMetrics(): Promise<Metric[]>;
  fetchMetricData(metricId: string, from: Date, to: Date, options: { aggregation: string; interval: string }): Promise<MetricDataPoint[]>;
  subscribe?(metricId: string, callback: (point: MetricDataPoint) => void): Promise<void>;
  cleanup?(): Promise<void>;
}

export interface JwtPayload {
  userId: string;
  email: string;
  role: string;
}

export interface WebSocketMessage {
  event: string;
  data: unknown;
}

export interface ApiResponse<T = unknown> {
  success: boolean;
  data?: T;
  error?: string;
  message?: string;
}
