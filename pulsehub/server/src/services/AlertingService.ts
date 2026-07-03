import { query, queryOne } from '../models/database.js';
import { MetricDataPoint, AlertRule, AlertEvent, AlertCondition } from '../types/index.js';

type AlertCallback = (event: AlertEvent) => void;

interface MovingAverageState {
  values: number[];
  windowSize: number;
}

export class AlertingService {
  private static instance: AlertingService;
  private rules: Map<string, AlertRule> = new Map();
  private activeAlerts: Map<string, AlertEvent> = new Map();
  private callbacks: Set<AlertCallback> = new Set();
  private movingAverages: Map<string, MovingAverageState> = new Map();

  private constructor() {}

  static getInstance(): AlertingService {
    if (!AlertingService.instance) {
      AlertingService.instance = new AlertingService();
    }
    return AlertingService.instance;
  }

  async initialize(): Promise<void> {
    const rules = await query<AlertRule>('SELECT * FROM alert_rules WHERE enabled = true');
    rules.forEach(rule => {
      this.rules.set(rule.id, rule);
    });
  }

  subscribe(callback: AlertCallback): void {
    this.callbacks.add(callback);
  }

  unsubscribe(callback: AlertCallback): void {
    this.callbacks.delete(callback);
  }

  async evaluateMetric(metricId: string, dataPoint: MetricDataPoint): Promise<void> {
    for (const [ruleId, rule] of this.rules) {
      if (rule.metricId !== metricId) continue;

      const isViolated = await this.checkCondition(rule, dataPoint);

      if (isViolated && !this.activeAlerts.has(ruleId)) {
        await this.triggerAlert(rule, dataPoint.value);
      } else if (!isViolated && this.activeAlerts.has(ruleId)) {
        await this.resolveAlert(ruleId);
      }
    }
  }

  private async checkCondition(rule: AlertRule, dataPoint: MetricDataPoint): Promise<boolean> {
    const condition = rule.condition as AlertCondition;

    if (condition.type === 'anomaly') {
      return this.detectAnomaly(rule.metricId, dataPoint.value);
    }

    return this.checkThreshold(dataPoint.value, condition);
  }

  private checkThreshold(value: number, condition: AlertCondition): boolean {
    const { operator, value: threshold } = condition;

    switch (operator) {
      case 'gt': return value > threshold;
      case 'lt': return value < threshold;
      case 'gte': return value >= threshold;
      case 'lte': return value <= threshold;
      case 'eq': return value === threshold;
      default: return false;
    }
  }

  private detectAnomaly(metricId: string, value: number): boolean {
    const state = this.movingAverages.get(metricId) || { values: [], windowSize: 50 };
    
    state.values.push(value);
    if (state.values.length > state.windowSize) {
      state.values.shift();
    }
    
    this.movingAverages.set(metricId, state);

    if (state.values.length < 10) return false;

    const mean = state.values.reduce((a, b) => a + b, 0) / state.values.length;
    const variance = state.values.reduce((sum, val) => sum + Math.pow(val - mean, 2), 0) / state.values.length;
    const stdDev = Math.sqrt(variance);

    if (stdDev === 0) return false;

    const zScore = Math.abs((value - mean) / stdDev);
    return zScore > 2.5;
  }

  private async triggerAlert(rule: AlertRule, value: number): Promise<void> {
    const event: AlertEvent = {
      id: crypto.randomUUID(),
      ruleId: rule.id,
      triggeredAt: new Date(),
      resolvedAt: null,
      value,
      message: `Alert "${rule.name}" triggered: ${rule.condition.type === 'threshold' 
        ? `value ${value} is ${rule.condition.operator} ${rule.condition.value}`
        : `anomalous value ${value} detected`}`,
    };

    await query(
      `INSERT INTO alert_events (id, rule_id, triggered_at, value, message) VALUES ($1, $2, $3, $4, $5)`,
      [event.id, event.ruleId, event.triggeredAt, event.value, event.message]
    );

    this.activeAlerts.set(rule.id, event);
    this.notifyCallbacks(event);
  }

  private async resolveAlert(ruleId: string): Promise<void> {
    const alert = this.activeAlerts.get(ruleId);
    if (!alert) return;

    await query(
      `UPDATE alert_events SET resolved_at = $1 WHERE id = $2`,
      [new Date(), alert.id]
    );

    this.activeAlerts.delete(ruleId);
  }

  private notifyCallbacks(event: AlertEvent): void {
    this.callbacks.forEach(callback => {
      try {
        callback(event);
      } catch (error) {
        console.error('Error in alert callback:', error);
      }
    });
  }

  getActiveAlerts(): AlertEvent[] {
    return Array.from(this.activeAlerts.values());
  }

  addRule(rule: AlertRule): void {
    this.rules.set(rule.id, rule);
  }

  removeRule(ruleId: string): void {
    this.rules.delete(ruleId);
    this.activeAlerts.delete(ruleId);
  }

  getRules(): AlertRule[] {
    return Array.from(this.rules.values());
  }
}

export const alertingService = AlertingService.getInstance();
