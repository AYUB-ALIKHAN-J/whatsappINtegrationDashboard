import express from 'express';
import mongoose from 'mongoose';
import { Customer, Department } from './models.js';
import { downloadWhatsAppMedia } from './mediaDownloader.js';
import { uploadMediaToS3, validateS3Config } from './s3Utils.js';
import { getWebSocketManager } from './websocketManager.js';

const router = express.Router();

// Create dynamic schema for individual chat collections
const createChatSchema = () => {
  return new mongoose.Schema({
    messageId: { type: String, required: true, unique: true },
    sender: { type: String, required: true },
    senderType: { type: String, enum: ['customer', 'staff'], required: true },
    senderName: { type: String },
    type: { type: String, enum: ['text', 'image', 'document', 'audio', 'video'], required: true },
    text: { type: String },
    fileId: { type: String },
    fileName: { type: String },
    caption: { type: String },
    mimeType: { type: String },
    department: { type: String, required: true },
    timestamp: { type: Date, default: Date.now },
    isRead: { type: Boolean, default: false }
  }, {
    timestamps: true
  });
};

// Function to get or create chat collection for a phone number
const getChatModel = (phone) => {
  const collectionName = `chat_${phone}`;
  
  // Check if model already exists
  if (mongoose.models[collectionName]) {
    return mongoose.models[collectionName];
  }
  
  // Create new model for this phone number
  const chatSchema = createChatSchema();
  return mongoose.model(collectionName, chatSchema, collectionName);
};

// WhatsApp webhook verification (GET)
router.get('/', (req, res) => {
  const verify_token = process.env.WHATSAPP_VERIFY_TOKEN;
  const mode = req.query['hub.mode'];
  const token = req.query['hub.verify_token'];
  const challenge = req.query['hub.challenge'];
  
  if (mode && token && mode === 'subscribe' && token === verify_token) {
    console.log('✅ WhatsApp webhook verified successfully');
    return res.status(200).send(challenge);
  }
  console.log('❌ WhatsApp webhook verification failed');
  res.sendStatus(403);
});

// WhatsApp webhook receiver (POST)
router.post('/', async (req, res) => {
  console.log('🔵 [WEBHOOK] Incoming request received');
  console.log('🔵 [WEBHOOK] Headers:', JSON.stringify(req.headers, null, 2));
  console.log('🔵 [WEBHOOK] Body:', JSON.stringify(req.body, null, 2));
  
  try {
    const entry = req.body.entry?.[0];
    const changes = entry?.changes?.[0];
    const message = changes?.value?.messages?.[0];
    
    console.log('🔍 [WEBHOOK] Parsed data:');
    console.log('  - Entry:', entry ? 'Found' : 'Missing');
    console.log('  - Changes:', changes ? 'Found' : 'Missing');  
    console.log('  - Message:', message ? 'Found' : 'Missing');
    
    if (message) {
      const phone = message.from;
      const messageId = message.id;
      
      console.log(`📱 [WEBHOOK] Processing message from: ${phone}`);
      console.log(`📱 [WEBHOOK] Message ID: ${messageId}`);
      console.log(`📱 [WEBHOOK] Message type: ${message.type || 'unknown'}`);
      
      // Handle different message types
      let messageData = {
        sender: phone,
        senderType: 'customer',
        department: 'Welcome', // Will be updated based on customer's current department
        messageId,
        timestamp: new Date(),
      };
      
      // Text message
      if (message.text) {
        messageData.text = message.text.body;
        messageData.type = 'text';
      }
      // Image message
      else if (message.image) {
        messageData.type = 'image';
        messageData.fileId = message.image.id;
        messageData.caption = message.image.caption || '';
        messageData.mimeType = message.image.mime_type;
        
        // Download and upload to S3
        try {
          const mediaData = await downloadWhatsAppMedia(message.image.id);
          const s3Result = await uploadMediaToS3(
            mediaData.buffer, 
            mediaData.fileName, 
            message.image.mime_type, 
            phone, 
            message.image.id
          );
          
          messageData.s3Url = s3Result.s3Url;
          messageData.s3Key = s3Result.s3Key;
          messageData.fileSize = s3Result.fileSize;
          messageData.fileName = mediaData.fileName;
          
          console.log(`📷 Image uploaded to S3 from ${phone}: ${(s3Result.fileSize / 1024).toFixed(1)}KB`);
        } catch (uploadError) {
          console.error(`❌ Image S3 upload failed for ${phone}:`, uploadError.message);
          // Continue without S3 data - at least we have the fileId
        }
      }
      // Document message
      else if (message.document) {
        messageData.type = 'document';
        messageData.fileId = message.document.id;
        messageData.fileName = message.document.filename;
        messageData.caption = message.document.caption || '';
        messageData.mimeType = message.document.mime_type;
        
        // Download and upload to S3
        try {
          const mediaData = await downloadWhatsAppMedia(message.document.id);
          const s3Result = await uploadMediaToS3(
            mediaData.buffer, 
            message.document.filename, 
            message.document.mime_type, 
            phone, 
            message.document.id
          );
          
          messageData.s3Url = s3Result.s3Url;
          messageData.s3Key = s3Result.s3Key;
          messageData.fileSize = s3Result.fileSize;
          messageData.fileName = mediaData.fileName || message.document.filename;
          
          console.log(`📄 Document uploaded to S3 from ${phone}: ${(s3Result.fileSize / 1024).toFixed(1)}KB - ${message.document.filename}`);
        } catch (uploadError) {
          console.error(`❌ Document S3 upload failed for ${phone}:`, uploadError.message);
          // Continue without S3 data - at least we have the fileId
        }
      }
      // Audio message
      else if (message.audio) {
        messageData.type = 'audio';
        messageData.fileId = message.audio.id;
        messageData.mimeType = message.audio.mime_type;
        
        // Download and upload to S3
        try {
          const mediaData = await downloadWhatsAppMedia(message.audio.id);
          const s3Result = await uploadMediaToS3(
            mediaData.buffer, 
            mediaData.fileName, 
            message.audio.mime_type, 
            phone, 
            message.audio.id
          );
          
          messageData.s3Url = s3Result.s3Url;
          messageData.s3Key = s3Result.s3Key;
          messageData.fileSize = s3Result.fileSize;
          messageData.fileName = mediaData.fileName;
          
          console.log(`🎵 Audio uploaded to S3 from ${phone}: ${(s3Result.fileSize / 1024).toFixed(1)}KB`);
        } catch (uploadError) {
          console.error(`❌ Audio S3 upload failed for ${phone}:`, uploadError.message);
          // Continue without S3 data - at least we have the fileId
        }
      }
      // Video message
      else if (message.video) {
        messageData.type = 'video';
        messageData.fileId = message.video.id;
        messageData.caption = message.video.caption || '';
        messageData.mimeType = message.video.mime_type;
        
        // Download and upload to S3
        try {
          const mediaData = await downloadWhatsAppMedia(message.video.id);
          const s3Result = await uploadMediaToS3(
            mediaData.buffer, 
            mediaData.fileName, 
            message.video.mime_type, 
            phone, 
            message.video.id
          );
          
          messageData.s3Url = s3Result.s3Url;
          messageData.s3Key = s3Result.s3Key;
          messageData.fileSize = s3Result.fileSize;
          messageData.fileName = mediaData.fileName;
          
          console.log(`🎥 Video uploaded to S3 from ${phone}: ${(s3Result.fileSize / 1024).toFixed(1)}KB`);
        } catch (uploadError) {
          console.error(`❌ Video S3 upload failed for ${phone}:`, uploadError.message);
          // Continue without S3 data - at least we have the fileId
        }
      }
      
      // Find existing customer or create new one
      let customer = await Customer.findOne({ phone });
      
      if (!customer) {
        // Rule: When a new customer sends a message, assign them to the first department (Welcome)
        const firstDepartment = await Department.findOne({ isActive: true }).sort({ order: 1 });
        const departmentName = firstDepartment ? firstDepartment.name : 'Welcome';
        
        customer = new Customer({
          name: `Customer ${phone.slice(-4)}`, // Default name using last 4 digits
          phone,
          status: departmentName,
          assignedDepartment: departmentName,
          messages: [],
        });
        console.log(`👤 New customer: ${phone} → ${departmentName} department`);
      }
      
      // Rule: Messages should be tagged with the department they belong to
      // Customer messages go to their current assigned department
      messageData.department = customer.assignedDepartment;
      messageData.senderName = customer.name;
      
      // Add message to customer's conversation history
      customer.messages.push(messageData);
      customer.updatedAt = new Date();
      
      await customer.save();
      
      // Send WebSocket notification for new customer message
      const wsManager = getWebSocketManager();
      const newMessage = customer.messages[customer.messages.length - 1];
      wsManager.broadcastMessageUpdate(customer._id.toString(), newMessage.toObject());
      
      const contentPreview = messageData.text || messageData.caption || `${messageData.type} file`;
      console.log(`💬 Message saved: ${customer.phone} (${customer.assignedDepartment}) - ${contentPreview.substring(0, 50)}${contentPreview.length > 50 ? '...' : ''}`);
    } else {
      console.log('⚠️  [WEBHOOK] No message found in request body');
      console.log('⚠️  [WEBHOOK] This might be a status update or other webhook event');
    }
    
    console.log('✅ [WEBHOOK] Request processed successfully');
    res.sendStatus(200);
  } catch (error) {
    console.error('❌ Webhook processing error:', error.message);
    console.error('❌ Stack trace:', error.stack);
    res.sendStatus(500);
  }
});

export default router;
