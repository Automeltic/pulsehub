import { Request, Response } from 'express';
import { query, queryOne } from '../models/database.js';
import { Metric, MetricDataPoint } from '../types/index.js';

export async function listMetrics(req: Request, res: Response): Promise<void> {
  try {
    const { serviceId } = req.query;
    let sql = 'SELECT * FROM metrics ORDER BY name';
    const params: string[] = [];

    if (serviceId) {
      sql = 'SELECT * FROM metrics WHERE service_id = $1 ORDER BY name';
      params.push(serviceId as string);
    }

    const metrics = await query<Metric>(sql, params);
    res.json({ success: true, data: metrics });
  } catch (error) {
    console.error('List metrics error:', error);
    res.status(500).json({ success: false, error: 'Internal server error' });
  }
}

export async function getMetric(req: Request, res: Response): Promise<void> {
  try {
    const { id } = req.params;
    const metric = await queryOne<Metric>('SELECT * FROM metrics WHERE id = $1', [id]);

    if (!metric) {
      res.status(404).json({ success: false, error: 'Metric not found' });
      return;
    }

    res.json({ success: true, data: metric });
  } catch (error) {
    console.error('Get metric error:', error);
    res.status(500).json({ success: false, error: 'Internal server error' });
  }
}

export async function getMetricData(req: Request, res: Response): Promise<void> {
  try {
    const { id } = req.params;
    const { from, to, aggregation = 'avg', interval = '1m' } = req.query;

    if (!from || !to) {
      res.status(400).json({ success: false, error: 'from and to query parameters are required' });
      return;
    }

    const fromDate = new Date(from as string);
    const toDate = new Date(to as string);

    const intervalMs = parseInterval(interval);
    const bucketCount = Math.min(Math.floor((toDate.getTime() - fromDate.getTime()) / intervalMs), 1000);

    const sql = `
      SELECT 
        time_bucket('${interval}'::interval, time) AS bucket,
        ${aggregation}(value) AS value
      FROM metric_data
      WHERE metric_id = $1 AND time >= $2 AND time <= $3
      GROUP BY bucket
      ORDER BY bucket
      LIMIT $4
    `;

    const dataPoints = await query<{ bucket: Date; value: number }>(sql, [id, fromDate, toDate, bucketCount]);

    const result: MetricDataPoint[] = dataPoints.map(dp => ({
      time: dp.bucket,
      metricId: id,
      value: dp.value,
      labels: {},
    }));

    res.json({
      success: true,
      data: {
        metricId: id,
        from: fromDate,
        to: toDate,
        interval,
        aggregation,
        data: result,
      },
    });
  } catch (error) {
    console.error('Get metric data error:', error);
    res.status(500).json({ success: false, error: 'Internal server error' });
  }
}

export async function createMetric(req: Request, res: Response): Promise<void> {
  try {
    const { serviceId, name, unit, type, labels } = req.body;

    if (!serviceId || !name) {
      res.status(400).json({ success: false, error: 'Service ID and name are required' });
      return;
    }

    const result = await queryOne<Metric>(
      `INSERT INTO metrics (service_id, name, unit, type, labels) VALUES ($1, $2, $3, $4, $5) 
       RETURNING *`,
      [serviceId, name, unit || 'gauge', type || 'gauge', JSON.stringify(labels || {})]
    );

    if (!result) {
      res.status(500).json({ success: false, error: 'Failed to create metric' });
      return;
    }

    res.status(201).json({ success: true, data: result });
  } catch (error) {
    console.error('Create metric error:', error);
    res.status(500).json({ success: false, error: 'Internal server error' });
  }
}

export async function deleteMetric(req: Request, res: Response): Promise<void> {
  try {
    const { id } = req.params;
    const result = await queryOne('DELETE FROM metrics WHERE id = $1 RETURNING id', [id]);

    if (!result) {
      res.status(404).json({ success: false, error: 'Metric not found' });
      return;
    }

    res.status(204).send();
  } catch (error) {
    console.error('Delete metric error:', error);
    res.status(500).json({ success: false, error: 'Internal server error' });
  }
}

function parseInterval(interval: string): number {
  const match = interval.match(/^(\d+)([smhd])$/);
  if (!match) return 60000;

  const value = parseInt(match[1], 10);
  const unit = match[2];

  const multipliers: Record<string, number> = { s: 1000, m: 60000, h: 3600000, d: 86400000 };
  return value * (multipliers[unit] || 60000);
}
