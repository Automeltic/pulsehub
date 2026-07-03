import { Server as HttpServer } from 'http';
import { Server, Socket } from 'socket.io';
import jwt from 'jsonwebtoken';
import { config } from '../config/index.js';
import { alertingService } from '../services/AlertingService.js';
import { JwtPayload, MetricDataPoint, AlertEvent } from '../types/index.js';

interface AuthenticatedSocket extends Socket {
  user?: JwtPayload;
}

class WebSocketManager {
  private static instance: WebSocketManager;
  private io: Server | null = null;
  private metricSubscriptions: Map<string, Set<string>> = new Map();
  private logSubscriptions: Map<string, Set<string>> = new Map();
  private traceSubscriptions: Set<string> = new Set();

  private constructor() {}

  static getInstance(): WebSocketManager {
    if (!WebSocketManager.instance) {
      WebSocketManager.instance = new WebSocketManager();
    }
    return WebSocketManager.instance;
  }

  initialize(server: HttpServer): void {
    this.io = new Server(server, {
      cors: {
        origin: config.cors.origin,
        methods: ['GET', 'POST'],
      },
    });

    this.io.use((socket: AuthenticatedSocket, next) => {
      const token = socket.handshake.auth.token || socket.handshake.query.token;

      if (!token) {
        return next(new Error('Authentication required'));
      }

      try {
        const decoded = jwt.verify(token as string, config.jwt.secret) as JwtPayload;
        socket.user = decoded;
        next();
      } catch {
        next(new Error('Invalid token'));
      }
    });

    this.io.on('connection', (socket: AuthenticatedSocket) => {
      console.log(`Client connected: ${socket.id}, user: ${socket.user?.email}`);

      socket.on('subscribe:metrics', (metricId: string) => {
        this.subscribeToMetric(socket.id, metricId);
      });

      socket.on('unsubscribe:metrics', (metricId: string) => {
        this.unsubscribeFromMetric(socket.id, metricId);
      });

      socket.on('subscribe:logs', (params: { serviceId?: string; level?: string }) => {
        this.subscribeToLogs(socket.id, params);
      });

      socket.on('unsubscribe:logs', () => {
        this.unsubscribeFromLogs(socket.id);
      });

      socket.on('subscribe:traces', () => {
        this.subscribeToTraces(socket.id);
      });

      socket.on('unsubscribe:traces', () => {
        this.unsubscribeFromTraces(socket.id);
      });

      socket.on('disconnect', () => {
        this.handleDisconnect(socket.id);
      });
    });

    alertingService.subscribe((event: AlertEvent) => {
      this.emit('alert:triggered', event);
    });

    console.log('WebSocket server initialized');
  }

  private subscribeToMetric(socketId: string, metricId: string): void {
    if (!this.metricSubscriptions.has(metricId)) {
      this.metricSubscriptions.set(metricId, new Set());
    }
    this.metricSubscriptions.get(metricId)!.add(socketId);
  }

  private unsubscribeFromMetric(socketId: string, metricId: string): void {
    const subscribers = this.metricSubscriptions.get(metricId);
    if (subscribers) {
      subscribers.delete(socketId);
      if (subscribers.size === 0) {
        this.metricSubscriptions.delete(metricId);
      }
    }
  }

  private subscribeToLogs(socketId: string, params: { serviceId?: string; level?: string }): void {
    const key = params.serviceId || '*';
    if (!this.logSubscriptions.has(key)) {
      this.logSubscriptions.set(key, new Set());
    }
    this.logSubscriptions.get(key)!.add(socketId);
  }

  private unsubscribeFromLogs(socketId: string): void {
    for (const [, subscribers] of this.logSubscriptions) {
      subscribers.delete(socketId);
    }
  }

  private subscribeToTraces(socketId: string): void {
    this.traceSubscriptions.add(socketId);
  }

  private unsubscribeFromTraces(socketId: string): void {
    this.traceSubscriptions.delete(socketId);
  }

  private handleDisconnect(socketId: string): void {
    for (const [metricId, subscribers] of this.metricSubscriptions) {
      subscribers.delete(socketId);
      if (subscribers.size === 0) {
        this.metricSubscriptions.delete(metricId);
      }
    }
    for (const [, subscribers] of this.logSubscriptions) {
      subscribers.delete(socketId);
    }
    this.traceSubscriptions.delete(socketId);
  }

  broadcastMetricUpdate(metricId: string, dataPoint: MetricDataPoint): void {
    if (!this.io) return;

    const subscribers = this.metricSubscriptions.get(metricId);
    if (subscribers && subscribers.size > 0) {
      this.io.to(Array.from(subscribers)).emit('metric:update', {
        metricId,
        ...dataPoint,
      });
    }
  }

  broadcastLog(serviceId: string, level: string, message: string): void {
    if (!this.io) return;

    const globalSubscribers = this.logSubscriptions.get('*');
    const serviceSubscribers = this.logSubscriptions.get(serviceId);

    const targets = new Set([...(globalSubscribers || []), ...(serviceSubscribers || [])]);
    if (targets.size > 0) {
      this.io.to(Array.from(targets)).emit('log:new', { serviceId, level, message, time: new Date() });
    }
  }

  broadcastTrace(traceId: string, serviceId: string, durationMs: number): void {
    if (!this.io || this.traceSubscriptions.size === 0) return;

    this.io.to(Array.from(this.traceSubscriptions)).emit('trace:new', {
      traceId,
      serviceId,
      durationMs,
      time: new Date(),
    });
  }

  emit(event: string, data: unknown): void {
    if (!this.io) return;
    this.io.emit(event, data);
  }

  getSubscriberCount(): { metrics: number; logs: number; traces: number } {
    const metricCount = Array.from(this.metricSubscriptions.values()).reduce((sum, set) => sum + set.size, 0);
    const logCount = Array.from(this.logSubscriptions.values()).reduce((sum, set) => sum + set.size, 0);
    return {
      metrics: metricCount,
      logs: logCount,
      traces: this.traceSubscriptions.size,
    };
  }
}

export const wsManager = WebSocketManager.getInstance();
