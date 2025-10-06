import express from 'express';
import axios from 'axios';
import { Customer } from './models.js';
import { downloadWhatsAppMedia } from './mediaDownloader.js';
import { uploadMediaToS3 } from './s3Utils.js';
import { getWebSocketManager } from './websocketManager.js';

const router = express.Router();

// Helper function to upload base64 file data to WhatsApp and get fileId
const uploadBase64ToWhatsApp = async (file_data, file_type, fileName) => {
  try {
    console.log('📤 [UPLOAD BASE64] Uploading to WhatsApp Media API...');
    
    // Convert base64 to buffer
    const fileBuffer = Buffer.from(file_data, 'base64');
    
    // Create FormData for WhatsApp Media API
    const FormData = (await import('form-data')).default;
    const formData = new FormData();
    formData.append('file', fileBuffer, {
      filename: fileName,
      contentType: file_type,
    });
    formData.append('messaging_product', 'whatsapp');
    
    const token = process.env.WHATSAPP_TOKEN;
    const phoneNumberId = process.env.PHONE_NUMBER_ID;
    
    const response = await axios.post(
      `https://graph.facebook.com/v19.0/${phoneNumberId}/media`,
      formData,
      {
        headers: {
          ...formData.getHeaders(),
          'Authorization': `Bearer ${token}`,
        },
      }
    );
    
    console.log('✅ [UPLOAD BASE64] WhatsApp upload success:', response.data);
    return response.data.id;
    
  } catch (error) {
    console.error('❌ [UPLOAD BASE64] WhatsApp upload failed:', error.response?.data || error.message);
    throw new Error(`Failed to upload file to WhatsApp: ${error.message}`);
  }
};

// Helper function to prepare WhatsApp message payload
const prepareMessagePayload = (messageInfo) => {
  const { phone, type, text, fileId, fileName, caption, staffName, department } = messageInfo;
  
  const basePayload = {
    messaging_product: 'whatsapp',
    to: phone,
    type,
  };

  const staffPrefix = `*${staffName} (${department}):* `;

  if (type === 'text') {
    basePayload.text = { body: staffPrefix + text };
  } else if (type === 'image') {
    basePayload.image = {
      id: fileId,
      caption: caption ? staffPrefix + caption : staffPrefix + 'Image',
    };
  } else if (type === 'document') {
    basePayload.document = {
      id: fileId,
      filename: fileName,
      caption: caption ? staffPrefix + caption : staffPrefix + 'Document',
    };
  } else if (type === 'audio') {
    basePayload.audio = { id: fileId };
  } else if (type === 'video') {
    basePayload.video = {
      id: fileId,
      caption: caption ? staffPrefix + caption : staffPrefix + 'Video',
    };
  }

  return basePayload;
};

// Helper function to handle S3 upload for staff media
const uploadStaffMediaToS3 = async (fileId, fileName, phone) => {
  try {
    console.log(`📤 Uploading staff media to S3: ${fileId}`);
    const mediaData = await downloadWhatsAppMedia(fileId);
    const s3Result = await uploadMediaToS3(
      mediaData.buffer,
      fileName || mediaData.fileName,
      mediaData.mimeType,
      phone,
      fileId
    );
    
    console.log(`✅ Staff media uploaded to S3: ${s3Result.s3Key} (${(s3Result.fileSize / 1024).toFixed(1)}KB)`);
    return {
      s3Url: s3Result.s3Url,
      s3Key: s3Result.s3Key,
      fileSize: s3Result.fileSize,
      mimeType: mediaData.mimeType,
    };
  } catch (uploadError) {
    console.error(`❌ Staff media S3 upload failed:`, uploadError.message);
    return null;
  }
};

// Helper function to validate request
const validateRequest = (req, res) => {
  const { phone, staffId, staffName, department, type = 'text', text, fileId, file_data } = req.body;
  
  if (!phone || !staffId || !staffName || !department) {
    res.status(400).json({ 
      error: 'Missing required fields: phone, staffId, staffName, department' 
    });
    return false;
  }
  
  if (type === 'text' && !text) {
    res.status(400).json({ error: 'Text is required for text messages' });
    return false;
  }
  
  if (type !== 'text' && !fileId && !file_data) {
    res.status(400).json({ error: 'FileId or file_data is required for media messages' });
    return false;
  }
  
  return true;
};

// Helper function to verify department access
const verifyDepartmentAccess = async (phone, department, res) => {
  const customer = await Customer.findOne({ phone });
  if (!customer) {
    res.status(404).json({ error: 'Customer not found' });
    return null;
  }
  
  if (customer.assignedDepartment !== department) {
    res.status(403).json({ 
      error: `Customer is assigned to ${customer.assignedDepartment} department, not ${department}` 
    });
    return null;
  }
  
  return customer;
};

// Send WhatsApp message via Cloud API with staff identification
router.post('/', async (req, res) => {
  console.log('🔵 [SEND MESSAGE] Request received:', {
    body: { ...req.body, file_data: req.body.file_data ? '[BASE64_DATA]' : undefined },
    headers: req.headers['content-type']
  });
  
  try {
    // Validate request
    if (!validateRequest(req, res)) return;
    
    const { phone, text, staffId, staffName, department, type = 'text', fileId, fileName, caption, file_data, file_type } = req.body;
    console.log('📋 [SEND MESSAGE] Parsed parameters:', {
      phone, text, staffId, staffName, department, type, fileId, fileName, caption,
      hasFileData: !!file_data, file_type
    });
    
    // Verify department access
    const customer = await verifyDepartmentAccess(phone, department, res);
    if (!customer) return;
    
    console.log('👤 [SEND MESSAGE] Customer found:', {
      id: customer._id,
      phone: customer.phone,
      name: customer.displayName,
      assignedDepartment: customer.assignedDepartment
    });
    
    const token = process.env.WHATSAPP_TOKEN;
    const phoneNumberId = process.env.PHONE_NUMBER_ID;
    
    // Handle file upload to WhatsApp if we have base64 data but no fileId
    let actualFileId = fileId;
    if (type !== 'text' && !fileId && file_data) {
      console.log('🔄 [SEND MESSAGE] Converting base64 to WhatsApp fileId...');
      actualFileId = await uploadBase64ToWhatsApp(file_data, file_type, fileName);
    }
    
    // Prepare and send message
    const messagePayload = prepareMessagePayload({ 
      phone, type, text, fileId: actualFileId, fileName, caption, staffName, department 
    });
    
    console.log('📤 [SEND MESSAGE] WhatsApp payload:', messagePayload);
    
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
    
    console.log('✅ [SEND MESSAGE] WhatsApp response:', response.data);
    
    // Prepare message data for database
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

    // Handle media upload to S3 if needed
    if (type !== 'text' && actualFileId) {
      console.log('🔄 [SEND MESSAGE] Processing media upload to S3...');
      messageData.fileId = actualFileId;
      messageData.fileName = fileName;
      messageData.caption = caption;
      messageData.mimeType = file_type || 'image/jpeg'; // Use provided file_type
      
      const s3Data = await uploadStaffMediaToS3(actualFileId, fileName, phone);
      if (s3Data) {
        Object.assign(messageData, s3Data);
        console.log('✅ [SEND MESSAGE] S3 data added to message:', {
          s3Url: s3Data.s3Url,
          s3Key: s3Data.s3Key,
          fileSize: s3Data.fileSize
        });
      } else {
        console.log('❌ [SEND MESSAGE] S3 upload failed, message saved without S3 data');
      }
    }
    
    // Save message to customer conversation
    customer.messages.push(messageData);
    await customer.save();
    
    // Send WebSocket notification for new message
    const wsManager = getWebSocketManager();
    const newMessage = customer.messages[customer.messages.length - 1];
    wsManager.broadcastMessageUpdate(customer._id.toString(), newMessage.toObject());
    
    console.log('💾 [SEND MESSAGE] Message saved to database:', {
      messageId: messageData.messageId,
      type: messageData.type,
      hasS3Data: !!(messageData.s3Url && messageData.s3Key),
      customer: customer.phone
    });
    
    res.json({ 
      success: true, 
      messageId: response.data.messages?.[0]?.id,
      type,
      customer: customer.toObject(),
    });
    
    console.log('🎉 [SEND MESSAGE] Complete success!');
    
  } catch (err) {
    console.error('❌ Send message error:', err.response?.data || err.message);
    res.status(500).json({ 
      error: err.response?.data?.error?.message || err.message 
    });
  }
});

export default router;
