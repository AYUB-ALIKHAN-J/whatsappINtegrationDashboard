import express from 'express';
import mongoose from 'mongoose';
import cors from 'cors';
import dotenv from 'dotenv';
import webhookRoutes from './webhook.js';
import customerRoutes from './customers.js';
import sendMessageRoutes from './sendMessage.js';
import staffRoutes from './staff.js';
import chatRoutes from './chat.js';
import adminRoutes from './admin.js';
import authRoutes from './auth.js';

dotenv.config();

const app = express();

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

// Health check endpoint
app.get('/', (req, res) => {
  res.json({ 
    message: 'WhatsApp Integration Backend API',
    status: 'running',
    timestamp: new Date().toISOString(),
    endpoints: {
      webhook: '/webhook',
      customers: '/customers',
      sendMessage: '/send-message',
      staff: '/staff',
      chat: '/chat'
    }
  });
});

const PORT = process.env.PORT || 3000;

mongoose.connect(process.env.MONGODB_URI, {
  useNewUrlParser: true,
  useUnifiedTopology: true,
})
.then(() => {
  app.listen(PORT, () => {
    console.log(`Server running on port ${PORT}`);
    console.log('Available endpoints:');
    console.log('- GET  /              - Health check');
    console.log('- POST /webhook       - WhatsApp webhook');
    console.log('- GET  /customers     - Get customers by department');
    console.log('- POST /customers/:phone/next - Move customer to next department');
    console.log('- POST /send-message  - Send WhatsApp message');
    console.log('- GET  /staff         - Get staff members');
    console.log('- POST /staff         - Create staff member');
  });
})
.catch((err) => {
  console.error('MongoDB connection error:', err);
});
