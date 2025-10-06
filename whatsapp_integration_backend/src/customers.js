
import express from 'express';
import { Customer } from './models.js';
import { getWebSocketManager } from './websocketManager.js';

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
    
    const customers = await Customer.find(filter);
    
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

    const customer = await Customer.findById(customerId);
    if (!customer) {
      console.error('❌ Customer not found:', customerId);
      return res.status(404).json({ error: 'Customer not found' });
    }
    
  // Dynamic workflow: get all departments in order
  // Use ESM import for Department model
  const { Department } = await import('./models.js');
  const departments = await Department.find({ isActive: true }).sort({ order: 1 });
  const deptNames = departments.map(d => d.name);
    let currentIdx = deptNames.indexOf(customer.status);
    let nextIdx = deptNames.indexOf(nextStatus);

    // Auto-rectify case mismatch for status/assignedDepartment
    if (currentIdx === -1) {
      const fixed = deptNames.findIndex(d => d.toLowerCase() === String(customer.status).toLowerCase());
      if (fixed !== -1) {
        console.warn(`⚠️  Auto-correcting customer status: '${customer.status}' → '${deptNames[fixed]}'`);
        customer.status = deptNames[fixed];
        currentIdx = fixed;
      }
    }
    if (nextIdx === -1) {
      const fixed = deptNames.findIndex(d => d.toLowerCase() === String(nextStatus).toLowerCase());
      if (fixed !== -1) {
        console.warn(`⚠️  Auto-correcting next status: '${nextStatus}' → '${deptNames[fixed]}'`);
        nextIdx = fixed;
      }
    }

    if (currentIdx === -1 || nextIdx === -1 || nextIdx !== currentIdx + 1) {
      console.error('❌ Invalid department transition:', { 
        customer: customer.status, 
        requested: nextStatus, 
        availableDepartments: deptNames 
      });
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

    // Fetch updated customer
    const updated = await Customer.findById(customerId);
    console.log(`✅ Customer ${updated.name} moved: ${previousStatus} → ${deptNames[nextIdx]}`);
    
    // Notify WebSocket clients of customer movement
    const wsManager = getWebSocketManager();
    if (wsManager) {
      wsManager.broadcastCustomerUpdate({
        ...updated.toObject(),
        previousDepartment: previousStatus
      }, 'move');
      
      // Also update department counts
      const counts = await Customer.aggregate([
        { $group: { _id: "$assignedDepartment", count: { $sum: 1 } } }
      ]);
      const result = {};
      counts.forEach(c => { result[c._id] = c.count; });
      wsManager.broadcastDepartmentCounts(result);
    }
    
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
    console.error('❌ Customer status update error:', error.message);
    res.status(500).json({ error: error.message });
  }
});

// Update customer name by ID (for frontend compatibility)
router.patch('/:customerId/name', async (req, res) => {
  try {
    const { customerId } = req.params;
    const { name } = req.body;
    
    const customer = await Customer.findByIdAndUpdate(
      customerId,
      { name },
      { new: true }
    );
    
    if (!customer) {
      console.error('❌ Customer not found for name update:', customerId);
      return res.status(404).json({ error: 'Customer not found' });
    }
    
    console.log(`✅ Customer name updated: ${customer.phone} → "${name}"`);
    
    // Notify WebSocket clients of customer name change
    const wsManager = getWebSocketManager();
    if (wsManager) {
      wsManager.broadcastCustomerUpdate(customer.toObject(), 'update');
    }
    
    res.json({ success: true, customer });
  } catch (error) {
    console.error('❌ Customer name update error:', error.message);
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
