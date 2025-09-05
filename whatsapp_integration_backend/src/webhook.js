import express from 'express';
import mongoose from 'mongoose';
import { Customer, Department } from './models.js';
import { downloadWhatsAppMedia } from './mediaDownloader.js';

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
  console.log('Webhook verification attempt:', { mode, token, challenge, verify_token });
  if (mode && token && mode === 'subscribe' && token === verify_token) {
    console.log('Webhook verified successfully');
    return res.status(200).send(challenge);
  }
  console.log('Webhook verification failed');
  res.sendStatus(403);
});

// WhatsApp webhook receiver (POST)
router.post('/', async (req, res) => {
  try {
    const entry = req.body.entry?.[0];
    const changes = entry?.changes?.[0];
    const message = changes?.value?.messages?.[0];
    
    if (message) {
      const phone = message.from;
      const messageId = message.id;
      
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
        
        // Download and store the image data
        try {
          const mediaData = await downloadWhatsAppMedia(message.image.id);
          messageData.file_data = mediaData.buffer;
          messageData.fileName = mediaData.fileName;
          console.log(`Image downloaded and stored for customer: ${phone}, Size: ${mediaData.buffer.length} bytes`);
        } catch (downloadError) {
          console.error(`Failed to download image for customer ${phone}:`, downloadError.message);
          // Continue without file_data - at least we have the fileId
        }
      }
      // Document message
      else if (message.document) {
        messageData.type = 'document';
        messageData.fileId = message.document.id;
        messageData.fileName = message.document.filename;
        messageData.caption = message.document.caption || '';
        messageData.mimeType = message.document.mime_type;
        
        // Download and store the document data
        try {
          const mediaData = await downloadWhatsAppMedia(message.document.id);
          messageData.file_data = mediaData.buffer;
          messageData.fileName = mediaData.fileName || message.document.filename;
          console.log(`Document downloaded and stored for customer: ${phone}, Size: ${mediaData.buffer.length} bytes`);
        } catch (downloadError) {
          console.error(`Failed to download document for customer ${phone}:`, downloadError.message);
          // Continue without file_data - at least we have the fileId
        }
      }
      // Audio message
      else if (message.audio) {
        messageData.type = 'audio';
        messageData.fileId = message.audio.id;
        messageData.mimeType = message.audio.mime_type;
        
        // Download and store the audio data
        try {
          const mediaData = await downloadWhatsAppMedia(message.audio.id);
          messageData.file_data = mediaData.buffer;
          messageData.fileName = mediaData.fileName;
          console.log(`Audio downloaded and stored for customer: ${phone}, Size: ${mediaData.buffer.length} bytes`);
        } catch (downloadError) {
          console.error(`Failed to download audio for customer ${phone}:`, downloadError.message);
          // Continue without file_data - at least we have the fileId
        }
      }
      // Video message
      else if (message.video) {
        messageData.type = 'video';
        messageData.fileId = message.video.id;
        messageData.caption = message.video.caption || '';
        messageData.mimeType = message.video.mime_type;
        
        // Download and store the video data
        try {
          const mediaData = await downloadWhatsAppMedia(message.video.id);
          messageData.file_data = mediaData.buffer;
          messageData.fileName = mediaData.fileName;
          console.log(`Video downloaded and stored for customer: ${phone}, Size: ${mediaData.buffer.length} bytes`);
        } catch (downloadError) {
          console.error(`Failed to download video for customer ${phone}:`, downloadError.message);
          // Continue without file_data - at least we have the fileId
        }
      }
      
      console.log('Received message:', { 
        phone, 
        type: messageData.type, 
        messageId,
        text: messageData.text || null,
        caption: messageData.caption || null,
        fileId: messageData.fileId || null
      });
      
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
        console.log('New customer created and assigned to first department:', phone, '->', departmentName);
      }
      
      // Rule: Messages should be tagged with the department they belong to
      // Customer messages go to their current assigned department
      messageData.department = customer.assignedDepartment;
      messageData.senderName = customer.name;
      
      // Add message to customer's conversation history
      customer.messages.push(messageData);
      customer.updatedAt = new Date();
      
      await customer.save();
      console.log(`Message saved for customer: ${customer.phone} (${customer.assignedDepartment} dept), Type: ${messageData.type}, Content:`, messageData.text || messageData.caption || `File: ${messageData.fileId}`);
    }
    
    res.sendStatus(200);
  } catch (error) {
    console.error('Webhook error:', error);
    res.sendStatus(500);
  }
});

export default router;
