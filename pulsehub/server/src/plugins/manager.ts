import * as fs from 'fs';
import * as path from 'path';
import { fileURLToPath } from 'url';
import { config } from '../config/index.js';
import { DataSourcePlugin, Metric, MetricDataPoint } from '../types/index.js';
import { query } from '../models/database.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

interface LoadedPlugin {
  name: string;
  version: string;
  plugin: DataSourcePlugin;
  config: Record<string, unknown>;
}

class PluginManager {
  private static instance: PluginManager;
  private plugins: Map<string, LoadedPlugin> = new Map();
  private prometheusPlugin: DataSourcePlugin | null = null;

  private constructor() {}

  static getInstance(): PluginManager {
    if (!PluginManager.instance) {
      PluginManager.instance = new PluginManager();
    }
    return PluginManager.instance;
  }

  async initialize(): Promise<void> {
    await this.loadBuiltinPlugins();
    await this.loadCustomPlugins();
  }

  private async loadBuiltinPlugins(): Promise<void> {
    this.prometheusPlugin = this.createPrometheusPlugin();
    await this.prometheusPlugin.initialize({ url: config.prometheus.url });
    this.plugins.set('prometheus', {
      name: 'prometheus',
      version: '1.0.0',
      plugin: this.prometheusPlugin,
      config: { url: config.prometheus.url },
    });
  }

  private async loadCustomPlugins(): Promise<void> {
    const pluginsDir = path.join(__dirname, '../../plugins');

    if (!fs.existsSync(pluginsDir)) {
      fs.mkdirSync(pluginsDir, { recursive: true });
      return;
    }

    const entries = fs.readdirSync(pluginsDir, { withFileTypes: true });
    for (const entry of entries) {
      if (entry.isDirectory() || entry.name.endsWith('.js') || entry.name.endsWith('.ts')) {
        try {
          const pluginPath = path.join(pluginsDir, entry.name);
          const plugin = await import(pluginPath);
          const defaultExport = plugin.default || plugin;
          if (defaultExport && typeof defaultExport.initialize === 'function') {
            await defaultExport.initialize({});
            this.plugins.set(entry.name, {
              name: entry.name,
              version: '1.0.0',
              plugin: defaultExport,
              config: {},
            });
          }
        } catch (error) {
          console.error(`Failed to load plugin ${entry.name}:`, error);
        }
      }
    }
  }

  private createPrometheusPlugin(): DataSourcePlugin {
    const fetchInterval = 15000;

    return {
      name: 'prometheus',
      version: '1.0.0',
      async initialize(cfg: Record<string, unknown>): Promise<void> {
        console.log('Prometheus plugin initialized with URL:', cfg.url);
      },
      async getMetrics(): Promise<Metric[]> {
        return [];
      },
      async fetchMetricData(
        metricId: string,
        from: Date,
        to: Date,
        options: { aggregation: string; interval: string }
      ): Promise<MetricDataPoint[]> {
        return [];
      },
      async subscribe(metricId: string, callback: (point: MetricDataPoint) => void): Promise<void> {
        setInterval(async () => {
          const mockDataPoint: MetricDataPoint = {
            time: new Date(),
            metricId,
            value: Math.random() * 100,
            labels: {},
          };
          callback(mockDataPoint);
        }, fetchInterval);
      },
      async cleanup(): Promise<void> {},
    };
  }

  getPlugin(name: string): DataSourcePlugin | undefined {
    return this.plugins.get(name)?.plugin;
  }

  getAllPlugins(): LoadedPlugin[] {
    return Array.from(this.plugins.values());
  }

  async loadPlugin(name: string, modulePath: string, config: Record<string, unknown>): Promise<void> {
    try {
      const plugin = await import(modulePath);
      const defaultExport = plugin.default || plugin;
      if (defaultExport && typeof defaultExport.initialize === 'function') {
        await defaultExport.initialize(config);
        this.plugins.set(name, {
          name,
          version: '1.0.0',
          plugin: defaultExport,
          config,
        });
      }
    } catch (error) {
      throw new Error(`Failed to load plugin ${name}: ${error}`);
    }
  }

  unloadPlugin(name: string): void {
    const loaded = this.plugins.get(name);
    if (loaded?.plugin.cleanup) {
      loaded.plugin.cleanup();
    }
    this.plugins.delete(name);
  }
}

export const pluginManager = PluginManager.getInstance();
