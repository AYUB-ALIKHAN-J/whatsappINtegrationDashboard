import express from 'express';
import axios from 'axios';
import { Customer } from './models.js';
import { ChatManager } from './chatManager.js';
import { getWebSocketManager } from './websocketManager.js';

const router = express.Router();

// Get messages for a specific customer (department-filtered)
router.get('/messages/:customerId', async (req, res) => {
  try {
  // const { customerId } = req.params; // Already declared above, remove duplicate
    const { customerId } = req.params;
    const customer = await Customer.findById(customerId);
    if (!customer) {
      return res.status(404).json({ error: 'Customer not found' });
    }
    let messages = customer.messages || [];
    messages = messages.sort((a, b) => new Date(a.timestamp) - new Date(b.timestamp));
    // Transform messages to frontend format (raw timestamp, stable id)
    const formattedMessages = messages.map(msg => {
      let fileDataBase64 = undefined;
      let mediaUrl = undefined;
      
      // Handle S3 media files
      if (msg.s3Url && msg.s3Key) {
        mediaUrl = `/api/media/${customer.phone}/${msg.messageId || msg._id}`;
      }
      // Legacy file_data handling (for backward compatibility)
      else if (msg.file_data) {
        if (Buffer.isBuffer(msg.file_data)) {
          fileDataBase64 = msg.file_data.toString('base64');
          // Create media URL for serving the file
          mediaUrl = `/chat/media/${customerId}/${msg._id}`;
        } else if (typeof msg.file_data === 'string') {
          fileDataBase64 = msg.file_data;
          mediaUrl = `/chat/media/${customerId}/${msg._id}`;
        }
      }
      
      return {
        id: msg._id?.toString(),
        content: msg.text || msg.caption || `${msg.type} file`,
        sender: msg.senderType,
        senderName: msg.senderName || (msg.senderType === 'customer' ? customer.name : 'Staff'),
        senderDepartment: msg.department,
        timestamp: msg.timestamp, // raw ISO string
        isRead: msg.read || msg.isRead, // Handle both field names
        type: msg.type,
        // S3 integration fields for media support
        s3Url: msg.s3Url,
        s3Key: msg.s3Key,
        fileSize: msg.fileSize,
        hasMedia: !!(msg.s3Url && msg.s3Key),
        mediaEndpoint: mediaUrl,
        // Legacy media fields for WhatsApp-like UI
        media_url: mediaUrl || msg.fileUrl || undefined,
        file_data: fileDataBase64,
        file_type: msg.mimeType || msg.file_type || (msg.type === 'image' ? 'image/png' : msg.type === 'document' ? 'application/pdf' : undefined),
        fileName: msg.fileName || undefined,
        mimeType: msg.mimeType
      };
    });
    res.json(formattedMessages);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Send message to customer (staff reply)
router.post('/messages', async (req, res) => {
  try {
    const { customerId, staffId, staffName, content, type, file_data, file_type, fileName } = req.body;

    const customer = await Customer.findById(customerId);
    if (!customer) {
      return res.status(404).json({ error: 'Customer not found' });
    }

    const mongoose = (await import('mongoose')).default;
    const { Message } = await import('./models.js');
    let now = new Date();
    let message = {
      _id: new mongoose.Types.ObjectId(),
      sender: staffId,
      senderName: staffName,
      senderType: 'staff',
      text: content,
      type: type || 'text',
      department: customer.assignedDepartment,
      timestamp: now,
      isRead: true,
      fileName: fileName,
      mimeType: file_type
    };
    // Store file_data as Buffer for image/document
    let fileDataBuffer = undefined;
    if ((type === 'image' || type === 'document') && file_data) {
      fileDataBuffer = Buffer.from(file_data, 'base64');
      message.file_data = fileDataBuffer;
    }

    // WhatsApp API integration
    try {
      const token = process.env.WHATSAPP_TOKEN;
      const phoneNumberId = process.env.PHONE_NUMBER_ID;
      if (!token || !phoneNumberId) {
        console.error('❌ WhatsApp credentials not configured - check WHATSAPP_TOKEN and PHONE_NUMBER_ID');
      } else {
        let messagePayload;
        let mediaId;
        if (type === 'image' || type === 'document') {
          // 1. Upload media to WhatsApp
          const mediaBuffer = Buffer.from(file_data, 'base64');
          const formData = new (await import('form-data')).default();
          formData.append('file', mediaBuffer, { filename: fileName, contentType: file_type });
          formData.append('messaging_product', 'whatsapp');
          const uploadRes = await axios.post(
            `https://graph.facebook.com/v17.0/${phoneNumberId}/media`,
            formData,
            {
              headers: {
                ...formData.getHeaders(),
                'Authorization': `Bearer ${token}`
              }
            }
          );
          mediaId = uploadRes.data.id;
        }

        // 2. Build message payload
        if (type === 'image') {
          messagePayload = {
            messaging_product: 'whatsapp',
            to: customer.phone,
            type: 'image',
            image: {
              id: mediaId,
              caption: content || ''
            }
          };
        } else if (type === 'document') {
          messagePayload = {
            messaging_product: 'whatsapp',
            to: customer.phone,
            type: 'document',
            document: {
              id: mediaId,
              caption: content || '',
              filename: fileName
            }
          };
        } else {
          // Default: text
          messagePayload = {
            messaging_product: 'whatsapp',
            to: customer.phone,
            type: 'text',
            text: {
              body: `*${staffName} (${customer.assignedDepartment}):* ${content}`
            }
          };
        }

        // 3. Send message
        const whatsappResponse = await axios.post(
          `https://graph.facebook.com/v17.0/${phoneNumberId}/messages`,
          messagePayload,
          {
            headers: {
              'Authorization': `Bearer ${token}`,
              'Content-Type': 'application/json'
            }
          }
        );
        const messageText = message.text || `${message.type} file`;
        console.log(`✅ WhatsApp message sent to ${customer.phone}: ${messageText.substring(0, 50)}${messageText.length > 50 ? '...' : ''}`);
      }
    } catch (whatsappError) {
      console.error('❌ WhatsApp API error:', whatsappError.response?.data || whatsappError.message);
    }

    customer.messages.push(message);
    customer.updatedAt = now;
    await customer.save();

    // Save to centralized Message collection
    const centralizedMsg = new Message({
      chat_id: customerId,
      from: staffId,
      to: customer.phone,
      timestamp: now,
      type: type || 'text',
      message: content,
      file_data: fileDataBuffer,
      file_type: file_type,
      fileName: fileName,
      media_url: undefined, // can be set if you store WhatsApp media URLs
      status: 'sent',
      whatsapp_message_id: undefined // can be set from WhatsApp API response
    });
    await centralizedMsg.save();

    const formattedMessage = {
      id: centralizedMsg._id?.toString(),
      content: content,
      sender: 'staff',
      senderName: staffName,
      senderDepartment: customer.assignedDepartment,
      timestamp: now,
      isRead: true,
      type: type || 'text',
      fileName: fileName,
      file_type: file_type
    };
    res.json(formattedMessage);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Get chat list (like WhatsApp main screen)
router.get('/list', async (req, res) => {
  try {
    const { department } = req.query;
    const chatList = await ChatManager.getChatList(department);
    
    res.json({
      success: true,
      chats: chatList,
      total: chatList.length
    });
  } catch (error) {
    console.error('❌ Chat list error:', error.message);
    res.status(500).json({ success: false, error: error.message });
  }
});

// Get full conversation for a specific customer
router.get('/conversation/:phone', async (req, res) => {
  try {
    const { phone } = req.params;
    const { limit = 50, offset = 0 } = req.query;
    
    const conversation = await ChatManager.getConversation(
      phone, 
      parseInt(limit), 
      parseInt(offset)
    );
    if (!conversation.customer) {
      return res.status(404).json({ 
        success: false, 
        error: 'Customer not found' 
      });
    }
    res.json({
      success: true,
      ...conversation
    });
  } catch (error) {
    console.error('❌ Conversation error:', error.message);
    res.status(500).json({ success: false, error: error.message });
  }
});

// Mark messages as read
router.post('/mark-read/:phone', async (req, res) => {
  try {
    const { phone } = req.params;
    const { messageIds } = req.body;
    
    const result = await ChatManager.markAsRead(phone, messageIds);
    res.json({ success: true, ...result });
  } catch (error) {
    console.error('❌ Mark as read error:', error.message);
    res.status(500).json({ success: false, error: error.message });
  }
});

// Get chat statistics
router.get('/stats/:phone?', async (req, res) => {
  try {
    const { phone } = req.params;
    const stats = await ChatManager.getChatStats(phone);
    
    if (phone && !stats) {
      return res.status(404).json({ 
        success: false, 
        error: 'Customer not found' 
      });
    }
    
    res.json({
      success: true,
      stats
    });
  } catch (error) {
    console.error('❌ Chat stats error:', error.message);
    res.status(500).json({ success: false, error: error.message });
  }
});

// Search messages
router.get('/search', async (req, res) => {
  try {
    const { query, phone, limit = 20 } = req.query;
    
    if (!query) {
      return res.status(400).json({ 
        success: false, 
        error: 'Search query is required' 
      });
    }
    
    const results = await ChatManager.searchMessages(query, phone, parseInt(limit));
    
    res.json({
      success: true,
      results,
      total: results.length,
      query
    });
  } catch (error) {
    console.error('❌ Message search error:', error.message);
    res.status(500).json({ success: false, error: error.message });
  }
});

// Legacy endpoint for backward compatibility (old format)
router.get('/:phone', async (req, res) => {
  try {
    const { phone } = req.params;
    const { department, lastMessageId } = req.query;
    
    const customer = await Customer.findOne({ phone });
    if (!customer) {
      return res.status(404).json({ error: 'Customer not found' });
    }
    
    // Get messages for the specified department (if provided)
    let messages = department 
      ? customer.messages.filter(msg => msg.department === department)
      : customer.messages;
    
    // If lastMessageId is provided, return only new messages
    if (lastMessageId) {
      const lastIndex = messages.findIndex(msg => msg.messageId === lastMessageId);
      if (lastIndex !== -1) {
        messages = messages.slice(lastIndex + 1);
      }
    }
    
    res.json({
      customer: {
        name: customer.name,
        phone: customer.phone,
        status: customer.status,
        assignedDepartment: customer.assignedDepartment,
      },
      messages,
      totalMessages: customer.messages.length,
      newMessagesCount: messages.length,
    });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Mark messages as read (legacy endpoint)
router.post('/:phone/read', async (req, res) => {
  try {
    const { phone } = req.params;
    const { messageIds, staffId } = req.body;
    
    const customer = await Customer.findOne({ phone });
    if (!customer) {
      return res.status(404).json({ error: 'Customer not found' });
    }
    
    // Mark specified messages as read
    messageIds.forEach(messageId => {
      const message = customer.messages.find(msg => msg.messageId === messageId);
      if (message) {
        message.read = true;
      }
    });
    
    await customer.save();
    
    res.json({ success: true, readCount: messageIds.length });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Get unread message count for department
router.get('/unread/:department', async (req, res) => {
  try {
    const { department } = req.params;
    
    const customers = await Customer.find({ assignedDepartment: department });
    
    let unreadCount = 0;
    const customerSummary = customers.map(customer => {
      const unreadMessages = customer.messages.filter(msg => 
        msg.department === department && 
        msg.senderType === 'customer' && 
        !msg.read
      );
      
      unreadCount += unreadMessages.length;
      
      return {
        phone: customer.phone,
        name: customer.name,
        unreadCount: unreadMessages.length,
        lastMessage: customer.messages[customer.messages.length - 1],
      };
    });
    
    res.json({
      department,
      totalUnreadCount: unreadCount,
      customers: customerSummary,
    });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Serve media files (images, documents, audio, video) from customer messages
router.get('/media/:customerId/:messageId', async (req, res) => {
  try {
    const { customerId, messageId } = req.params;
    
    const customer = await Customer.findById(customerId);
    if (!customer) {
      return res.status(404).json({ error: 'Customer not found' });
    }
    
    // Find the message with the media
    const message = customer.messages.find(msg => msg._id?.toString() === messageId);
    if (!message) {
      return res.status(404).json({ error: 'Message not found' });
    }
    
    // Check if the message has file data
    if (!message.file_data || !message.mimeType) {
      return res.status(404).json({ error: 'Media file not found' });
    }
    
    // Set appropriate headers
    res.set({
      'Content-Type': message.mimeType,
      'Content-Length': message.file_data.length,
      'Cache-Control': 'public, max-age=86400' // Cache for 24 hours
    });
    
    // Send the file data
    res.send(message.file_data);
    
  } catch (error) {
    console.error('❌ Media serving error:', error.message);
    res.status(500).json({ error: 'Failed to serve media file' });
  }
});

export default router;
