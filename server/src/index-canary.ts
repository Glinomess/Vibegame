import express from 'express';
import cors from 'cors';
import { createServer } from 'http';
import { Server as SocketIOServer } from 'socket.io';
import Redis from 'ioredis';
import { config } from 'dotenv';

// Load environment variables
config();

// Import routes
import featureFlagsRouter from './routes/feature-flags';
import canaryRouter from './routes/canary';
import userTestingRouter from './routes/user-testing';
import feedbackRouter from './routes/feedback';
import canaryTestingRouter from './routes/canary-testing';
import canaryManagementRouter, { initializeCanaryManagement } from './routes/canary-management';

// Import services
import CanaryMetricsService from './services/canary-metrics';
import BacklogPrioritizationService from './services/backlog-prioritization';

const app: express.Application = express();
const server = createServer(app);
const io = new SocketIOServer(server, {
  cors: {
    origin: "*",
    methods: ["GET", "POST"]
  }
});

// Initialize Redis (use shared instance)
import { redis } from './redis.js';

// Initialize services
const canaryMetricsService = new CanaryMetricsService(redis);
const backlogPrioritizationService = new BacklogPrioritizationService(redis);

// Initialize canary management
initializeCanaryManagement(redis);

// Middleware
app.use(cors());
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));

// Health check endpoint
app.get('/health', (req, res) => {
  res.json({
    status: 'healthy',
    timestamp: new Date().toISOString(),
    environment: process.env.NODE_ENV || 'development',
    canary: process.env.CANARY_RELEASE === 'true',
  });
});

// API routes
app.use('/api/feature-flags', featureFlagsRouter);
app.use('/api/canary', canaryRouter);
app.use('/api/user-testing', userTestingRouter);
app.use('/api/feedback', feedbackRouter);
app.use('/api/canary-testing', canaryTestingRouter);
app.use('/api/canary-management', canaryManagementRouter);

// Canary traffic detection middleware
app.use((req, res, next) => {
  const isCanary = req.headers['x-canary-traffic'] === 'true';
  req.isCanary = isCanary;
  next();
});

// Canary metrics tracking middleware
app.use(async (req, res, next) => {
  const startTime = Date.now();
  
  res.on('finish', async () => {
    const duration = Date.now() - startTime;
    const isCanary = req.isCanary || false;
    
    // Track request metrics
    await canaryMetricsService.trackEvent({
      type: 'request',
      timestamp: Date.now(),
      data: {
        method: req.method,
        path: req.path,
        statusCode: res.statusCode,
        duration,
      },
      isCanary,
    });
    
    // Track errors
    if (res.statusCode >= 400) {
      await canaryMetricsService.trackEvent({
        type: 'error',
        timestamp: Date.now(),
        data: {
          errorType: res.statusCode >= 500 ? 'server_error' : 'client_error',
          statusCode: res.statusCode,
          path: req.path,
        },
        isCanary,
      });
    }
    
    // Track response time
    await canaryMetricsService.trackEvent({
      type: 'response_time',
      timestamp: Date.now(),
      data: {
        p95: duration,
        p99: duration,
        average: duration,
      },
      isCanary,
    });
  });
  
  next();
});

// WebSocket connection handling
io.on('connection', (socket) => {
  console.log('Client connected:', socket.id);
  
  // Track connection metrics
  canaryMetricsService.trackEvent({
    type: 'connection',
    timestamp: Date.now(),
    data: {
      socketId: socket.id,
      userAgent: socket.handshake.headers['user-agent'],
    },
    isCanary: socket.handshake.headers['x-canary-traffic'] === 'true',
  });
  
  socket.on('disconnect', (reason) => {
    console.log('Client disconnected:', socket.id, reason);
    
    // Track disconnection metrics
    canaryMetricsService.trackEvent({
      type: 'disconnection',
      timestamp: Date.now(),
      data: {
        socketId: socket.id,
        reason,
      },
      isCanary: socket.handshake.headers['x-canary-traffic'] === 'true',
    });
  });
  
  // Handle canary-specific events
  socket.on('canary:feedback', async (data) => {
    try {
      // Track feedback submission
      await canaryMetricsService.trackEvent({
        type: 'feedback',
        timestamp: Date.now(),
        data: {
          feedbackType: data.type,
          rating: data.rating,
          category: data.category,
        },
        isCanary: true,
      });
      
      socket.emit('canary:feedback:ack', { success: true });
    } catch (error) {
      console.error('Error handling canary feedback:', error);
      socket.emit('canary:feedback:ack', { success: false, error: error.message });
    }
  });
  
  // Handle user testing events
  socket.on('user-testing:start', async (data) => {
    try {
      await canaryMetricsService.trackEvent({
        type: 'user_testing_start',
        timestamp: Date.now(),
        data: {
          sessionId: data.sessionId,
          participants: data.participants?.length || 0,
        },
        isCanary: true,
      });
      
      socket.emit('user-testing:start:ack', { success: true });
    } catch (error) {
      console.error('Error handling user testing start:', error);
      socket.emit('user-testing:start:ack', { success: false, error: error.message });
    }
  });
  
  // Handle media sync events
  socket.on('media:sync', async (data) => {
    try {
      await canaryMetricsService.trackEvent({
        type: 'media_sync',
        timestamp: Date.now(),
        data: {
          accuracy: data.accuracy,
          drift: data.drift,
          latency: data.latency,
        },
        isCanary: true,
      });
      
      socket.emit('media:sync:ack', { success: true });
    } catch (error) {
      console.error('Error handling media sync:', error);
      socket.emit('media:sync:ack', { success: false, error: error.message });
    }
  });
});

// Error handling middleware
app.use((error: any, req: express.Request, res: express.Response, next: express.NextFunction) => {
  console.error('Error:', error);
  
  // Track error metrics
  canaryMetricsService.trackEvent({
    type: 'error',
    timestamp: Date.now(),
    data: {
      errorType: 'application_error',
      message: error.message,
      stack: error.stack,
      path: req.path,
    },
    isCanary: req.isCanary || false,
  });
  
  res.status(500).json({
    error: 'Internal server error',
    message: process.env.NODE_ENV === 'development' ? error.message : 'Something went wrong',
  });
});

// Initialize services
async function initializeServices() {
  try {
    await canaryMetricsService.initialize();
    await backlogPrioritizationService.initialize();
    
    console.log('All services initialized successfully');
  } catch (error) {
    console.error('Error initializing services:', error);
    process.exit(1);
  }
}

// Start server
const PORT = process.env.PORT || 3000;
const HOST = process.env.HOST || '0.0.0.0';

server.listen(PORT, HOST, async () => {
  console.log(`Canary release server running on ${HOST}:${PORT}`);
  console.log(`Environment: ${process.env.NODE_ENV || 'development'}`);
  console.log(`Canary release: ${process.env.CANARY_RELEASE === 'true' ? 'enabled' : 'disabled'}`);
  
  await initializeServices();
});

// Graceful shutdown
process.on('SIGTERM', () => {
  console.log('SIGTERM received, shutting down gracefully');
  server.close(() => {
    console.log('Server closed');
    process.exit(0);
  });
});

process.on('SIGINT', () => {
  console.log('SIGINT received, shutting down gracefully');
  server.close(() => {
    console.log('Server closed');
    process.exit(0);
  });
});

export { app, server, io, redis, canaryMetricsService, backlogPrioritizationService };
