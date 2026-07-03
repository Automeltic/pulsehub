import { Request, Response } from 'express';
import { query, queryOne } from '../models/database.js';
import { AlertRule, AlertEvent } from '../types/index.js';

export async function listAlertRules(req: Request, res: Response): Promise<void> {
  try {
    const { metricId, enabled } = req.query;
    let sql = 'SELECT * FROM alert_rules WHERE 1=1';
    const params: unknown[] = [];
    let paramIndex = 1;

    if (metricId) {
      sql += ` AND metric_id = $${paramIndex++}`;
      params.push(metricId);
    }

    if (enabled !== undefined) {
      sql += ` AND enabled = $${paramIndex++}`;
      params.push(enabled === 'true');
    }

    sql += ' ORDER BY created_at DESC';

    const rules = await query<AlertRule>(sql, params);
    res.json({ success: true, data: rules });
  } catch (error) {
    console.error('List alert rules error:', error);
    res.status(500).json({ success: false, error: 'Internal server error' });
  }
}

export async function getAlertRule(req: Request, res: Response): Promise<void> {
  try {
    const { id } = req.params;
    const rule = await queryOne<AlertRule>('SELECT * FROM alert_rules WHERE id = $1', [id]);

    if (!rule) {
      res.status(404).json({ success: false, error: 'Alert rule not found' });
      return;
    }

    res.json({ success: true, data: rule });
  } catch (error) {
    console.error('Get alert rule error:', error);
    res.status(500).json({ success: false, error: 'Internal server error' });
  }
}

export async function createAlertRule(req: Request, res: Response): Promise<void> {
  try {
    const { name, description, metricId, condition, severity, enabled } = req.body;

    if (!name || !metricId || !condition) {
      res.status(400).json({ success: false, error: 'Name, metricId, and condition are required' });
      return;
    }

    const result = await queryOne<AlertRule>(
      `INSERT INTO alert_rules (user_id, name, description, metric_id, condition, severity, enabled) 
       VALUES ($1, $2, $3, $4, $5, $6, $7) RETURNING *`,
      [
        req.body.userId || req.body.user?.userId,
        name,
        description || '',
        metricId,
        JSON.stringify(condition),
        severity || 'warning',
        enabled ?? true,
      ]
    );

    if (!result) {
      res.status(500).json({ success: false, error: 'Failed to create alert rule' });
      return;
    }

    res.status(201).json({ success: true, data: result });
  } catch (error) {
    console.error('Create alert rule error:', error);
    res.status(500).json({ success: false, error: 'Internal server error' });
  }
}

export async function updateAlertRule(req: Request, res: Response): Promise<void> {
  try {
    const { id } = req.params;
    const { name, description, condition, severity, enabled } = req.body;

    const existing = await queryOne<AlertRule>('SELECT * FROM alert_rules WHERE id = $1', [id]);
    if (!existing) {
      res.status(404).json({ success: false, error: 'Alert rule not found' });
      return;
    }

    const result = await queryOne<AlertRule>(
      `UPDATE alert_rules SET name = $1, description = $2, condition = $3, severity = $4, enabled = $5 
       WHERE id = $6 RETURNING *`,
      [
        name ?? existing.name,
        description ?? existing.description,
        condition ? JSON.stringify(condition) : JSON.stringify(existing.condition),
        severity ?? existing.severity,
        enabled ?? existing.enabled,
        id,
      ]
    );

    res.json({ success: true, data: result });
  } catch (error) {
    console.error('Update alert rule error:', error);
    res.status(500).json({ success: false, error: 'Internal server error' });
  }
}

export async function deleteAlertRule(req: Request, res: Response): Promise<void> {
  try {
    const { id } = req.params;
    const result = await queryOne('DELETE FROM alert_rules WHERE id = $1 RETURNING id', [id]);

    if (!result) {
      res.status(404).json({ success: false, error: 'Alert rule not found' });
      return;
    }

    res.status(204).send();
  } catch (error) {
    console.error('Delete alert rule error:', error);
    res.status(500).json({ success: false, error: 'Internal server error' });
  }
}

export async function listAlertEvents(req: Request, res: Response): Promise<void> {
  try {
    const { ruleId, from, to, limit = 100 } = req.query;
    let sql = 'SELECT * FROM alert_events WHERE 1=1';
    const params: unknown[] = [];
    let paramIndex = 1;

    if (ruleId) {
      sql += ` AND rule_id = $${paramIndex++}`;
      params.push(ruleId);
    }

    if (from) {
      sql += ` AND triggered_at >= $${paramIndex++}`;
      params.push(new Date(from as string));
    }

    if (to) {
      sql += ` AND triggered_at <= $${paramIndex++}`;
      params.push(new Date(to as string));
    }

    sql += ' ORDER BY triggered_at DESC LIMIT $' + paramIndex;
    params.push(parseInt(limit as string, 10));

    const events = await query<AlertEvent>(sql, params);
    res.json({ success: true, data: events });
  } catch (error) {
    console.error('List alert events error:', error);
    res.status(500).json({ success: false, error: 'Internal server error' });
  }
}
