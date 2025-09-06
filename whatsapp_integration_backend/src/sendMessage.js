import express from 'express';
import axios from 'axios';
import { Customer, Staff } from './models.js';

const router = express.Router();

// Send WhatsApp message via Cloud API with staff identification
router.post('/', async (req, res) => {
  try {
    const { phone, text, staffId, staffName, department, type = 'text', fileId, fileName, caption } = req.body;
    
    // Validate required fields
    if (!phone || !staffId || !staffName || !department) {
      return res.status(400).json({ 
        error: 'Missing required fields: phone, staffId, staffName, department' 
      });
    }
    
    // Validate message content
    if (type === 'text' && !text) {
      return res.status(400).json({ error: 'Text is required for text messages' });
    }
    
    if (type !== 'text' && !fileId) {
      return res.status(400).json({ error: 'FileId is required for media messages' });
    }
    
    const token = process.env.WHATSAPP_TOKEN;
    const phoneNumberId = process.env.PHONE_NUMBER_ID;
    
    // Find customer and verify department access
    const customer = await Customer.findOne({ phone });
    if (!customer) {
      return res.status(404).json({ error: 'Customer not found' });
    }
    
    // Verify staff can send to this customer (must be in same department)
    if (customer.assignedDepartment !== department) {
      return res.status(403).json({ 
        error: `Customer is assigned to ${customer.assignedDepartment} department, not ${department}` 
      });
    }
    
    let messagePayload;
    let messageWithStaffId;
    
    // Prepare message based on type
    if (type === 'text') {
      messageWithStaffId = `*${staffName} (${department}):* ${text}`;
      messagePayload = {
        messaging_product: 'whatsapp',
        to: phone,
        type: 'text',
        text: { body: messageWithStaffId },
      };
    } else if (type === 'image') {
      messagePayload = {
        messaging_product: 'whatsapp',
        to: phone,
        type: 'image',
        image: { 
          id: fileId,
          caption: caption ? `*${staffName} (${department}):* ${caption}` : `*${staffName} (${department}):* Image`
        },
      };
    } else if (type === 'document') {
      messagePayload = {
        messaging_product: 'whatsapp',
        to: phone,
        type: 'document',
        document: { 
          id: fileId,
          filename: fileName,
          caption: caption ? `*${staffName} (${department}):* ${caption}` : `*${staffName} (${department}):* Document`
        },
      };
    } else if (type === 'audio') {
      messagePayload = {
        messaging_product: 'whatsapp',
        to: phone,
        type: 'audio',
        audio: { id: fileId },
      };
    } else if (type === 'video') {
      messagePayload = {
        messaging_product: 'whatsapp',
        to: phone,
        type: 'video',
        video: { 
          id: fileId,
          caption: caption ? `*${staffName} (${department}):* ${caption}` : `*${staffName} (${department}):* Video`
        },
      };
    }
    
    // Send message to WhatsApp
    const response = await axios.post(
      `https://graph.facebook.com/v19.0/${phoneNumberId}/messages`,
      messagePayload,
      {
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
      }
    );
    
    // Save message in customer's conversation history
    const messageData = {
      sender: staffId,
      senderName: staffName,
      senderType: 'staff',
      text: text || caption || '',
      type,
      department,
      messageId: response.data.messages?.[0]?.id,
      delivered: true,
    };
    
    // Add file-related fields if it's a media message
    if (type !== 'text') {
      messageData.fileId = fileId;
      messageData.fileName = fileName;
      messageData.caption = caption;
    }
    
    customer.messages.push(messageData);
    await customer.save();
    
    res.json({ 
      success: true, 
      messageId: response.data.messages?.[0]?.id,
      type,
      customer: customer.toObject(),
    });
    
  } catch (err) {
    console.error('❌ Send message error:', err.response?.data || err.message);
    res.status(500).json({ 
      error: err.response?.data?.error?.message || err.message 
    });
  }
});

export default router;
