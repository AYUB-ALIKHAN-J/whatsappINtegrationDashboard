import express from 'express';
import mongoose from 'mongoose';
import cors from 'cors';
import dotenv from 'dotenv';
import http from 'http';
import webhookRoutes from './webhook.js';
import customerRoutes from './customers.js';
import sendMessageRoutes from './sendMessage.js';
import staffRoutes from './staff.js';
import chatRoutes from './chat.js';
import adminRoutes from './admin.js';
import authRoutes from './auth.js';
import mediaRoutes from './mediaServer.js';
import { validateS3Config, testS3Connection } from './s3Utils.js';
import { initializeWebSocket } from './websocketManager.js';

dotenv.config();

const app = express();
const server = http.createServer(app);

// Initialize WebSocket server on separate port (8001)
const wsManager = initializeWebSocket(8001);

// Enable CORS for frontend communication
app.use(cors({
  origin: ['http://localhost:3000', 'http://localhost:5173', 'http://localhost:4173', 'http://localhost:8080'],
  credentials: true
}));

// Increase body size limit for file uploads (e.g., 25mb)
app.use(express.json({ limit: '25mb' }));
app.use(express.json());

// Routes
app.use('/webhook', webhookRoutes);
app.use('/customers', customerRoutes);
app.use('/send-message', sendMessageRoutes);
app.use('/staff', staffRoutes);
app.use('/chat', chatRoutes);
app.use('/admin', adminRoutes);
app.use('/auth', authRoutes);
app.use('/api/media', mediaRoutes);

// Health check endpoint
app.get('/', (req, res) => {
  const uptime = process.uptime();
  const dbStatus = mongoose.connection.readyState === 1 ? 'Connected' : 'Disconnected';
  
  res.json({ 
    service: 'WhatsApp Integration Backend API',
    status: 'running',
    version: '1.0.0',
    environment: process.env.NODE_ENV || 'development',
    timestamp: new Date().toISOString(),
    uptime: {
      seconds: Math.floor(uptime),
      human: `${Math.floor(uptime / 3600)}h ${Math.floor((uptime % 3600) / 60)}m ${Math.floor(uptime % 60)}s`
    },
    database: {
      status: dbStatus,
      name: mongoose.connection.name || 'Unknown'
    },
    configuration: {
      port: PORT,
      whatsappConfigured: !!process.env.WHATSAPP_TOKEN,
      mongoConfigured: !!process.env.MONGODB_URI,
      s3Configured: validateS3Config()
    },
    endpoints: {
      webhook: '/webhook',
      customers: '/customers',
      sendMessage: '/send-message',
      staff: '/staff',
      chat: '/chat',
      admin: '/admin',
      auth: '/auth',
      media: '/api/media'
    }
  });
});

const PORT = process.env.PORT || 3000;
const NODE_ENV = process.env.NODE_ENV || 'development';

// Graceful shutdown handling
process.on('SIGTERM', () => {
  console.log('🛑 SIGTERM received. Shutting down gracefully...');
  mongoose.connection.close();
  process.exit(0);
});

process.on('SIGINT', () => {
  console.log('🛑 SIGINT received. Shutting down gracefully...');
  mongoose.connection.close();
  process.exit(0);
});

console.log('🚀 Starting WhatsApp Integration Backend...');
console.log(`📋 Environment: ${NODE_ENV}`);
console.log(`🗃️  Database URI: ${process.env.MONGODB_URI ? 'Configured' : 'Not configured'}`);
console.log(`📱 WhatsApp Token: ${process.env.WHATSAPP_TOKEN ? 'Configured' : 'Not configured'}`);

// Validate S3 configuration
if (validateS3Config()) {
  console.log('☁️  AWS S3: Configuration valid');
  
  // Test S3 connection on startup (async, non-blocking)
  testS3Connection().then((connected) => {
    if (connected) {
      console.log('✅ AWS S3: Connection test successful');
    } else {
      console.log('❌ AWS S3: Connection test failed - check your credentials and bucket');
    }
  }).catch((error) => {
    console.log('⚠️  AWS S3: Connection test error:', error.message);
  });
} else {
  console.log('⚠️  AWS S3: Configuration incomplete - media files will not work properly');
}

mongoose.connect(process.env.MONGODB_URI)
.then(() => {
  console.log('✅ MongoDB connected successfully');
  
  server.listen(PORT, () => {
    console.log('='.repeat(60));
    console.log(`🌟 WhatsApp Integration Backend Server`);
    console.log(`🚀 Server running on port ${PORT}`);
    console.log(`🌍 Environment: ${NODE_ENV}`);
    console.log(`📊 Database: Connected`);
    console.log(`🔌 WebSocket: Enabled at /ws`);
    console.log(`⏰ Started at: ${new Date().toISOString()}`);
    console.log('='.repeat(60));
    console.log('📡 Available Endpoints:');
    console.log('├── GET  /              - Health check & system status');
    console.log('├── POST /webhook       - WhatsApp webhook receiver');
    console.log('├── WS   /ws           - WebSocket for real-time updates');
    console.log('├── GET  /customers     - Get customers by department');
    console.log('├── PATCH /customers/:id/status - Update customer status');
    console.log('├── PATCH /customers/:id/name   - Update customer name');
    console.log('├── POST /send-message  - Send WhatsApp message');
    console.log('├── GET  /chat/list     - Get chat list');
    console.log('├── GET  /chat/messages/:id - Get customer messages');
    console.log('├── GET  /staff         - Get staff members');
    console.log('├── POST /staff         - Create staff member');
    console.log('├── POST /auth/admin/login - Admin authentication');
    console.log('├── POST /auth/staff/login - Staff authentication');
    console.log('├── GET  /api/media/:phone/:messageId - Get media file');
    console.log('├── GET  /api/media/info/:phone/:messageId - Get media info');
    console.log('├── GET  /api/media/direct/:phone/:messageId - Direct media access');
    console.log('└── POST /api/media/batch-urls - Batch media URL generation');
    console.log('='.repeat(60));
    console.log('✨ Backend is ready to receive WhatsApp webhooks!');
  });
})
.catch(err => {
  console.error('❌ MongoDB connection error:', err);
  process.exit(1);
});

// Export WebSocket manager for use in other modules
export { wsManager };
