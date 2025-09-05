
import express from 'express';
import { Customer, Staff } from './models.js';
import mongoose from 'mongoose';

const router = express.Router();

// Get customer counts per department
router.get('/counts/by-department', async (req, res) => {
  try {
    // Aggregate counts by assignedDepartment
    const counts = await Customer.aggregate([
      { $group: { _id: "$assignedDepartment", count: { $sum: 1 } } }
    ]);
    // Format as { department: count }
    const result = {};
    counts.forEach(c => { result[c._id] = c.count; });
    res.json({ success: true, counts: result });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});


// Create a new customer (for testing purposes)
router.post('/', async (req, res) => {
  try {
    const { name, phone, assignedDepartment } = req.body;
    
    const customer = new Customer({
      name,
      phone,
      status: 'Welcome', // All customers start in Welcome
      assignedDepartment: assignedDepartment || 'Welcome',
      messages: []
    });
    
    await customer.save();
    
    res.json({ 
      success: true, 
      message: 'Customer created successfully', 
      customer: {
        id: customer._id,
        name: customer.name,
        phone: customer.phone,
        status: customer.status,
        assignedDepartment: customer.assignedDepartment
      }
    });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

// Get customers filtered by department/status (role-based access)
router.get('/', async (req, res) => {
  try {
    const { department, status } = req.query;
    
    // Rule: Only show customers assigned to the requesting department
    const filter = {};
    if (department) {
      filter.assignedDepartment = department;
    }
    if (status) {
      filter.status = status;
    }
    console.log('[DEBUG] /customers filter:', filter);
    const customers = await Customer.find(filter);
    console.log('[DEBUG] /customers result:', customers.map(c => ({ id: c._id, name: c.name, assignedDepartment: c.assignedDepartment })));
    
    // Rule: Only show messages relevant to the current department
    const filteredCustomers = customers.map(customer => {
      // Filter messages to show only those for the requesting department
      const relevantMessages = customer.messages.filter(msg => 
        msg.department === department || msg.department === customer.assignedDepartment
      );
      
      // Get last message info for the customer list
      const lastMessage = relevantMessages[relevantMessages.length - 1];
      
      return {
        id: customer._id,
        name: customer.name,
        phone: customer.phone,
        status: customer.status,
        assignedDepartment: customer.assignedDepartment,
        lastMessage: lastMessage?.text || lastMessage?.caption || (lastMessage?.type && lastMessage?.type !== 'text' ? `${lastMessage?.type} file` : null),
        lastMessageTime: lastMessage ? new Date(lastMessage.timestamp).toLocaleString() : null,
        unreadCount: relevantMessages.filter(msg => !msg.isRead && msg.senderType === 'customer').length,
        messageCount: relevantMessages.length,
        createdAt: customer.createdAt,
        updatedAt: customer.updatedAt
      };
    });
    
    res.json(filteredCustomers);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Get specific customer details (department-specific messages)
router.get('/:phone', async (req, res) => {
  try {
    const { phone } = req.params;
    const { department } = req.query;
    
    const customer = await Customer.findOne({ phone });
    if (!customer) {
      return res.status(404).json({ error: 'Customer not found' });
    }
    
    // Filter messages based on department access
    let messages = customer.messages;
    if (department) {
      messages = messages.filter(msg => msg.department === department);
    }
    
    res.json({
      ...customer.toObject(),
      messages,
    });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Move customer to next department (workflow progression)
router.patch('/:customerId/status', async (req, res) => {
  try {
    const { customerId } = req.params;
    const { status: nextStatus } = req.body;
    console.log('==============================');
    console.log('[DEBUG] PATCH /:customerId/status called');
    console.log('Params:', req.params);
    console.log('Body:', req.body);
    console.log('Headers:', req.headers);
    console.log('------------------------------');
    console.log('[DEBUG] PATCH /:customerId/status', { customerId, nextStatus, body: req.body });

    const customer = await Customer.findById(customerId);
    if (!customer) {
      console.error('[ERROR] Customer not found:', customerId);
      return res.status(404).json({ error: 'Customer not found' });
    }
    console.log('[DEBUG] Before move:', {
      id: customer._id,
      status: customer.status,
      assignedDepartment: customer.assignedDepartment
    });
  // Dynamic workflow: get all departments in order
  // Use ESM import for Department model
  const { Department } = await import('./models.js');
  const departments = await Department.find({ isActive: true });
    const deptNames = departments.map(d => d.name);
    let currentIdx = deptNames.indexOf(customer.status);
    let nextIdx = deptNames.indexOf(nextStatus);

    // Auto-rectify case mismatch for status/assignedDepartment
    if (currentIdx === -1) {
      const fixed = deptNames.findIndex(d => d.toLowerCase() === String(customer.status).toLowerCase());
      if (fixed !== -1) {
        console.warn(`[WARN] Auto-correcting customer.status from '${customer.status}' to '${deptNames[fixed]}'`);
        customer.status = deptNames[fixed];
        currentIdx = fixed;
      }
    }
    if (nextIdx === -1) {
      const fixed = deptNames.findIndex(d => d.toLowerCase() === String(nextStatus).toLowerCase());
      if (fixed !== -1) {
        console.warn(`[WARN] Auto-correcting nextStatus from '${nextStatus}' to '${deptNames[fixed]}'`);
        nextIdx = fixed;
      }
    }

    if (currentIdx === -1 || nextIdx === -1 || nextIdx !== currentIdx + 1) {
      console.error('[ERROR] Invalid transition', { currentIdx, nextIdx, deptNames, customerStatus: customer.status, nextStatus });
      return res.status(400).json({
        error: `Invalid transition from ${customer.status} to ${nextStatus}`
      });
    }

    const previousStatus = customer.status;
    customer.status = deptNames[nextIdx];
    customer.assignedDepartment = deptNames[nextIdx];
    customer.updatedAt = new Date();
    // Save customer status change
    await customer.save();

    // Insert system message into centralized messages collection
    const { Message } = await import('./models.js');
    const systemMsg = {
      chat_id: customer._id.toString(),
      from: 'system',
      to: customer.phone,
      timestamp: new Date(),
      type: 'system',
      message: `Customer transferred from ${previousStatus} to ${deptNames[nextIdx]} department`,
      status: 'delivered',
      whatsapp_message_id: null
    };
    await Message.create(systemMsg);

    // Fetch again to confirm
    const updated = await Customer.findById(customerId);
    console.log('[DEBUG] After move:', {
      id: updated._id,
      status: updated.status,
      assignedDepartment: updated.assignedDepartment
    });
    res.json({
      message: `Customer moved from ${previousStatus} to ${deptNames[nextIdx]} department`,
      customer: {
        id: updated._id,
        name: updated.name,
        phone: updated.phone,
        status: updated.status,
        assignedDepartment: updated.assignedDepartment
      }
    });
  } catch (error) {
    console.error('[ERROR] Exception in PATCH /:customerId/status', error);
    res.status(500).json({ error: error.message, stack: error.stack });
  }
});

// Update customer name by ID (for frontend compatibility)
router.patch('/:customerId/name', async (req, res) => {
  try {
    const { customerId } = req.params;
    const { name } = req.body;
    
    console.log('[DEBUG] PATCH /:customerId/name called', { customerId, name });
    
    const customer = await Customer.findByIdAndUpdate(
      customerId,
      { name },
      { new: true }
    );
    
    if (!customer) {
      console.error('[ERROR] Customer not found:', customerId);
      return res.status(404).json({ error: 'Customer not found' });
    }
    
    console.log('[DEBUG] Customer name updated successfully:', customer.name);
    res.json({ success: true, customer });
  } catch (error) {
    console.error('[ERROR] Failed to update customer name:', error);
    res.status(500).json({ error: error.message });
  }
});

// Update customer details
router.put('/:phone', async (req, res) => {
  try {
    const { phone } = req.params;
    const { name } = req.body;
    
    const customer = await Customer.findOneAndUpdate(
      { phone },
      { name },
      { new: true }
    );
    
    if (!customer) {
      return res.status(404).json({ error: 'Customer not found' });
    }
    
    res.json(customer);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

export default router;
