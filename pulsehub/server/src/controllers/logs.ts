import { Request, Response } from 'express';
import { query } from '../models/database.js';
import { LogEntry } from '../types/index.js';

export async function searchLogs(req: Request, res: Response): Promise<void> {
  try {
    const { serviceId, query: searchQuery, level, from, to, limit = 100 } = req.query;

    let sql = 'SELECT * FROM logs WHERE 1=1';
    const params: unknown[] = [];
    let paramIndex = 1;

    if (serviceId) {
      sql += ` AND service_id = $${paramIndex++}`;
      params.push(serviceId);
    }

    if (level) {
      sql += ` AND level = $${paramIndex++}`;
      params.push(level);
    }

    if (from) {
      sql += ` AND time >= $${paramIndex++}`;
      params.push(new Date(from as string));
    }

    if (to) {
      sql += ` AND time <= $${paramIndex++}`;
      params.push(new Date(to as string));
    }

    if (searchQuery) {
      sql += ` AND message ILIKE $${paramIndex++}`;
      params.push(`%${searchQuery}%`);
    }

    sql += ' ORDER BY time DESC LIMIT $' + paramIndex;
    params.push(parseInt(limit as string, 10));

    const logs = await query<LogEntry>(sql, params);

    res.json({
      success: true,
      data: {
        logs,
        total: logs.length,
        limit: parseInt(limit as string, 10),
      },
    });
  } catch (error) {
    console.error('Search logs error:', error);
    res.status(500).json({ success: false, error: 'Internal server error' });
  }
}

export async function createLog(req: Request, res: Response): Promise<void> {
  try {
    const { serviceId, level, message, metadata } = req.body;

    if (!serviceId || !message) {
      res.status(400).json({ success: false, error: 'Service ID and message are required' });
      return;
    }

    const result = await query(
      `INSERT INTO logs (service_id, level, message, metadata) VALUES ($1, $2, $3, $4) RETURNING *`,
      [serviceId, level || 'info', message, JSON.stringify(metadata || {})]
    );

    res.status(201).json({ success: true, data: result[0] });
  } catch (error) {
    console.error('Create log error:', error);
    res.status(500).json({ success: false, error: 'Internal server error' });
  }
}
