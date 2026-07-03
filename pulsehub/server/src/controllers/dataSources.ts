import { Request, Response } from 'express';
import { query, queryOne } from '../models/database.js';
import { DataSource } from '../types/index.js';

interface DataSourceBody {
  name: string;
  type: string;
  config: Record<string, unknown>;
  enabled?: boolean;
}

export async function listDataSources(req: Request, res: Response): Promise<void> {
  try {
    const dataSources = await query<DataSource>(
      'SELECT id, name, type, config, enabled, created_at FROM data_sources ORDER BY created_at DESC'
    );
    res.json({ success: true, data: dataSources });
  } catch (error) {
    console.error('List data sources error:', error);
    res.status(500).json({ success: false, error: 'Internal server error' });
  }
}

export async function getDataSource(req: Request, res: Response): Promise<void> {
  try {
    const { id } = req.params;
    const dataSource = await queryOne<DataSource>(
      'SELECT id, name, type, config, enabled, created_at FROM data_sources WHERE id = $1',
      [id]
    );

    if (!dataSource) {
      res.status(404).json({ success: false, error: 'Data source not found' });
      return;
    }

    res.json({ success: true, data: dataSource });
  } catch (error) {
    console.error('Get data source error:', error);
    res.status(500).json({ success: false, error: 'Internal server error' });
  }
}

export async function createDataSource(req: Request, res: Response): Promise<void> {
  try {
    const { name, type, config, enabled } = req.body as DataSourceBody;

    if (!name || !type || !config) {
      res.status(400).json({ success: false, error: 'Name, type, and config are required' });
      return;
    }

    const result = await queryOne<DataSource>(
      `INSERT INTO data_sources (name, type, config, enabled) VALUES ($1, $2, $3, $4) 
       RETURNING id, name, type, config, enabled, created_at`,
      [name, type, JSON.stringify(config), enabled ?? true]
    );

    if (!result) {
      res.status(500).json({ success: false, error: 'Failed to create data source' });
      return;
    }

    res.status(201).json({ success: true, data: result });
  } catch (error) {
    console.error('Create data source error:', error);
    res.status(500).json({ success: false, error: 'Internal server error' });
  }
}

export async function updateDataSource(req: Request, res: Response): Promise<void> {
  try {
    const { id } = req.params;
    const { name, type, config, enabled } = req.body as DataSourceBody;

    const existing = await queryOne<DataSource>('SELECT * FROM data_sources WHERE id = $1', [id]);
    if (!existing) {
      res.status(404).json({ success: false, error: 'Data source not found' });
      return;
    }

    const result = await queryOne<DataSource>(
      `UPDATE data_sources SET name = $1, type = $2, config = $3, enabled = $4 
       WHERE id = $5 RETURNING id, name, type, config, enabled, created_at`,
      [name ?? existing.name, type ?? existing.type, config ? JSON.stringify(config) : JSON.stringify(existing.config), enabled ?? existing.enabled, id]
    );

    res.json({ success: true, data: result });
  } catch (error) {
    console.error('Update data source error:', error);
    res.status(500).json({ success: false, error: 'Internal server error' });
  }
}

export async function deleteDataSource(req: Request, res: Response): Promise<void> {
  try {
    const { id } = req.params;
    const result = await queryOne('DELETE FROM data_sources WHERE id = $1 RETURNING id', [id]);

    if (!result) {
      res.status(404).json({ success: false, error: 'Data source not found' });
      return;
    }

    res.status(204).send();
  } catch (error) {
    console.error('Delete data source error:', error);
    res.status(500).json({ success: false, error: 'Internal server error' });
  }
}
