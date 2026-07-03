import { Request, Response } from 'express';
import { query, queryOne } from '../models/database.js';
import { Service } from '../types/index.js';

export async function listServices(req: Request, res: Response): Promise<void> {
  try {
    const { sourceId } = req.query;
    let sql = 'SELECT * FROM services ORDER BY name';
    const params: string[] = [];

    if (sourceId) {
      sql = 'SELECT * FROM services WHERE data_source_id = $1 ORDER BY name';
      params.push(sourceId as string);
    }

    const services = await query<Service>(sql, params);
    res.json({ success: true, data: services });
  } catch (error) {
    console.error('List services error:', error);
    res.status(500).json({ success: false, error: 'Internal server error' });
  }
}

export async function getService(req: Request, res: Response): Promise<void> {
  try {
    const { id } = req.params;
    const service = await queryOne<Service>('SELECT * FROM services WHERE id = $1', [id]);

    if (!service) {
      res.status(404).json({ success: false, error: 'Service not found' });
      return;
    }

    res.json({ success: true, data: service });
  } catch (error) {
    console.error('Get service error:', error);
    res.status(500).json({ success: false, error: 'Internal server error' });
  }
}

export async function createService(req: Request, res: Response): Promise<void> {
  try {
    const { name, dataSourceId, metadata } = req.body;

    if (!name || !dataSourceId) {
      res.status(400).json({ success: false, error: 'Name and data source ID are required' });
      return;
    }

    const result = await queryOne<Service>(
      `INSERT INTO services (name, data_source_id, metadata) VALUES ($1, $2, $3) 
       RETURNING *`,
      [name, dataSourceId, JSON.stringify(metadata || {})]
    );

    if (!result) {
      res.status(500).json({ success: false, error: 'Failed to create service' });
      return;
    }

    res.status(201).json({ success: true, data: result });
  } catch (error) {
    console.error('Create service error:', error);
    res.status(500).json({ success: false, error: 'Internal server error' });
  }
}

export async function deleteService(req: Request, res: Response): Promise<void> {
  try {
    const { id } = req.params;
    const result = await queryOne('DELETE FROM services WHERE id = $1 RETURNING id', [id]);

    if (!result) {
      res.status(404).json({ success: false, error: 'Service not found' });
      return;
    }

    res.status(204).send();
  } catch (error) {
    console.error('Delete service error:', error);
    res.status(500).json({ success: false, error: 'Internal server error' });
  }
}
