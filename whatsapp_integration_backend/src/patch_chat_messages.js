// Patch for /chat/messages/:customerId endpoint to include media fields for WhatsApp-like chat UI
import express from 'express';
import { Customer } from './models.js';

const router = express.Router();

// PATCH: Add media fields to message response for WhatsApp-like chat UI
router.get('/messages/:customerId', async (req, res) => {
  try {
    const { customerId } = req.params;
    const customer = await Customer.findById(customerId);
    if (!customer) {
      return res.status(404).json({ error: 'Customer not found' });
    }
    let messages = customer.messages || [];
    messages = messages.sort((a, b) => new Date(a.timestamp) - new Date(b.timestamp));
    const formattedMessages = messages.map(msg => ({
      id: msg._id?.toString(),
      content: msg.text || msg.caption || `${msg.type} file`,
      sender: msg.senderType,
      senderName: msg.senderName || (msg.senderType === 'customer' ? customer.name : 'Staff'),
      senderDepartment: msg.department,
      timestamp: msg.timestamp,
      isRead: msg.isRead,
      type: msg.type,
      // Media fields for WhatsApp-like UI
      media_url: msg.fileUrl || undefined,
      file_data: msg.file_data ? msg.file_data.toString('base64') : undefined,
      file_type: msg.mimeType || undefined,
      fileName: msg.fileName || undefined
    }));
    res.json(formattedMessages);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

export default router;
