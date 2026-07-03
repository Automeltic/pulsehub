import { Request, Response } from 'express';
import { query, queryOne } from '../models/database.js';
import { Dashboard, DashboardPanel } from '../types/index.js';

export async function listDashboards(req: Request, res: Response): Promise<void> {
  try {
    const dashboards = await query<Dashboard>(
      'SELECT * FROM dashboards ORDER BY created_at DESC'
    );
    res.json({ success: true, data: dashboards });
  } catch (error) {
    console.error('List dashboards error:', error);
    res.status(500).json({ success: false, error: 'Internal server error' });
  }
}

export async function getDashboard(req: Request, res: Response): Promise<void> {
  try {
    const { id } = req.params;
    const dashboard = await queryOne<Dashboard>(
      'SELECT * FROM dashboards WHERE id = $1',
      [id]
    );

    if (!dashboard) {
      res.status(404).json({ success: false, error: 'Dashboard not found' });
      return;
    }

    const panels = await query<DashboardPanel>(
      'SELECT * FROM dashboard_panels WHERE dashboard_id = $1 ORDER BY position',
      [id]
    );

    res.json({
      success: true,
      data: { ...dashboard, panels },
    });
  } catch (error) {
    console.error('Get dashboard error:', error);
    res.status(500).json({ success: false, error: 'Internal server error' });
  }
}

export async function createDashboard(req: Request, res: Response): Promise<void> {
  try {
    const { name, layout, userId } = req.body;

    if (!name) {
      res.status(400).json({ success: false, error: 'Name is required' });
      return;
    }

    const result = await queryOne<Dashboard>(
      `INSERT INTO dashboards (user_id, name, layout) VALUES ($1, $2, $3) RETURNING *`,
      [userId || req.body.user?.userId, name, JSON.stringify(layout || { columns: 12, panels: [] })]
    );

    if (!result) {
      res.status(500).json({ success: false, error: 'Failed to create dashboard' });
      return;
    }

    res.status(201).json({ success: true, data: result });
  } catch (error) {
    console.error('Create dashboard error:', error);
    res.status(500).json({ success: false, error: 'Internal server error' });
  }
}

export async function updateDashboard(req: Request, res: Response): Promise<void> {
  try {
    const { id } = req.params;
    const { name, layout } = req.body;

    const existing = await queryOne<Dashboard>('SELECT * FROM dashboards WHERE id = $1', [id]);
    if (!existing) {
      res.status(404).json({ success: false, error: 'Dashboard not found' });
      return;
    }

    const result = await queryOne<Dashboard>(
      `UPDATE dashboards SET name = $1, layout = $2 WHERE id = $3 RETURNING *`,
      [name ?? existing.name, layout ? JSON.stringify(layout) : JSON.stringify(existing.layout), id]
    );

    res.json({ success: true, data: result });
  } catch (error) {
    console.error('Update dashboard error:', error);
    res.status(500).json({ success: false, error: 'Internal server error' });
  }
}

export async function deleteDashboard(req: Request, res: Response): Promise<void> {
  try {
    const { id } = req.params;
    const result = await queryOne('DELETE FROM dashboards WHERE id = $1 RETURNING id', [id]);

    if (!result) {
      res.status(404).json({ success: false, error: 'Dashboard not found' });
      return;
    }

    res.status(204).send();
  } catch (error) {
    console.error('Delete dashboard error:', error);
    res.status(500).json({ success: false, error: 'Internal server error' });
  }
}

export async function listPanels(req: Request, res: Response): Promise<void> {
  try {
    const { dashboardId } = req.params;
    const panels = await query<DashboardPanel>(
      'SELECT * FROM dashboard_panels WHERE dashboard_id = $1 ORDER BY position',
      [dashboardId]
    );
    res.json({ success: true, data: panels });
  } catch (error) {
    console.error('List panels error:', error);
    res.status(500).json({ success: false, error: 'Internal server error' });
  }
}

export async function createPanel(req: Request, res: Response): Promise<void> {
  try {
    const { dashboardId, metricId, chartType, position, options } = req.body;

    if (!dashboardId || !metricId) {
      res.status(400).json({ success: false, error: 'Dashboard ID and metric ID are required' });
      return;
    }

    const result = await queryOne<DashboardPanel>(
      `INSERT INTO dashboard_panels (dashboard_id, metric_id, chart_type, position, options) 
       VALUES ($1, $2, $3, $4, $5) RETURNING *`,
      [dashboardId, metricId, chartType || 'line', JSON.stringify(position || { x: 0, y: 0, w: 6, h: 3 }), JSON.stringify(options || {})]
    );

    if (!result) {
      res.status(500).json({ success: false, error: 'Failed to create panel' });
      return;
    }

    res.status(201).json({ success: true, data: result });
  } catch (error) {
    console.error('Create panel error:', error);
    res.status(500).json({ success: false, error: 'Internal server error' });
  }
}

export async function updatePanel(req: Request, res: Response): Promise<void> {
  try {
    const { id } = req.params;
    const { metricId, chartType, position, options } = req.body;

    const existing = await queryOne<DashboardPanel>('SELECT * FROM dashboard_panels WHERE id = $1', [id]);
    if (!existing) {
      res.status(404).json({ success: false, error: 'Panel not found' });
      return;
    }

    const result = await queryOne<DashboardPanel>(
      `UPDATE dashboard_panels SET metric_id = $1, chart_type = $2, position = $3, options = $4 
       WHERE id = $5 RETURNING *`,
      [
        metricId ?? existing.metricId,
        chartType ?? existing.chartType,
        position ? JSON.stringify(position) : JSON.stringify(existing.position),
        options ? JSON.stringify(options) : JSON.stringify(existing.options),
        id,
      ]
    );

    res.json({ success: true, data: result });
  } catch (error) {
    console.error('Update panel error:', error);
    res.status(500).json({ success: false, error: 'Internal server error' });
  }
}

export async function deletePanel(req: Request, res: Response): Promise<void> {
  try {
    const { id } = req.params;
    const result = await queryOne('DELETE FROM dashboard_panels WHERE id = $1 RETURNING id', [id]);

    if (!result) {
      res.status(404).json({ success: false, error: 'Panel not found' });
      return;
    }

    res.status(204).send();
  } catch (error) {
    console.error('Delete panel error:', error);
    res.status(500).json({ success: false, error: 'Internal server error' });
  }
}
