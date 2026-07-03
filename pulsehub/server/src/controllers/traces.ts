import { Request, Response } from 'express';
import { query } from '../models/database.js';
import { Span } from '../types/index.js';

export async function listTraces(req: Request, res: Response): Promise<void> {
  try {
    const { serviceId, limit = 100 } = req.query;

    let sql = 'SELECT DISTINCT ON (trace_id) * FROM spans WHERE 1=1';
    const params: unknown[] = [];
    let paramIndex = 1;

    if (serviceId) {
      sql += ` AND service_id = $${paramIndex++}`;
      params.push(serviceId);
    }

    sql += ' ORDER BY trace_id, time DESC LIMIT $' + paramIndex;
    params.push(parseInt(limit as string, 10));

    const traces = await query<Span>(sql, params);

    res.json({
      success: true,
      data: {
        traces,
        total: traces.length,
      },
    });
  } catch (error) {
    console.error('List traces error:', error);
    res.status(500).json({ success: false, error: 'Internal server error' });
  }
}

export async function getTrace(req: Request, res: Response): Promise<void> {
  try {
    const { traceId } = req.params;

    const spans = await query<Span>(
      'SELECT * FROM spans WHERE trace_id = $1 ORDER BY time ASC',
      [traceId]
    );

    if (spans.length === 0) {
      res.status(404).json({ success: false, error: 'Trace not found' });
      return;
    }

    res.json({ success: true, data: { traceId, spans } });
  } catch (error) {
    console.error('Get trace error:', error);
    res.status(500).json({ success: false, error: 'Internal server error' });
  }
}

export async function createSpan(req: Request, res: Response): Promise<void> {
  try {
    const { traceId, spanId, parentSpanId, serviceId, operationName, durationMs, tags } = req.body;

    if (!traceId || !spanId || !serviceId) {
      res.status(400).json({ success: false, error: 'traceId, spanId, and serviceId are required' });
      return;
    }

    const result = await query(
      `INSERT INTO spans (time, trace_id, span_id, parent_span_id, service_id, operation_name, duration_ms, tags) 
       VALUES (NOW(), $1, $2, $3, $4, $5, $6, $7) RETURNING *`,
      [traceId, spanId, parentSpanId, serviceId, operationName, durationMs, JSON.stringify(tags || {})]
    );

    res.status(201).json({ success: true, data: result[0] });
  } catch (error) {
    console.error('Create span error:', error);
    res.status(500).json({ success: false, error: 'Internal server error' });
  }
}
