
import express from 'express';
import { Staff, Department } from './models.js';
import bcrypt from 'bcrypt';

const router = express.Router();

// Permanently delete department
router.delete('/departments/:id/permanent', async (req, res) => {
  try {
    const { id } = req.params;
    const department = await Department.findByIdAndDelete(id);
    if (!department) {
      return res.status(404).json({ success: false, error: 'Department not found' });
    }
    res.json({ success: true, message: 'Department permanently deleted', department });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

// Admin login (simple check - you can enhance this)
router.post('/login', async (req, res) => {
  try {
    const { username, password } = req.body;
    
    // Simple admin check (you can enhance this with proper admin table)
    if (username === 'admin' && password === 'admin123') {
      res.json({ 
        success: true, 
        message: 'Admin logged in successfully',
        role: 'admin'
      });
    } else {
      res.status(401).json({ success: false, error: 'Invalid admin credentials' });
    }
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

// Get all departments
router.get('/departments', async (req, res) => {
  try {
    const departments = await Department.find({ isActive: true }).sort({ order: 1 });
    res.json({ success: true, departments });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

// Create new department
router.post('/departments', async (req, res) => {
  try {
    const { name, order } = req.body;
    
    const department = new Department({
      name,
      order: order || 1
    });
    
    await department.save();
    res.json({ success: true, message: 'Department created successfully', department });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

// Update department
router.put('/departments/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const updates = req.body;
    
  // If updates include isActive, this is a soft delete/restore
  const department = await Department.findByIdAndUpdate(id, updates, { new: true });
    if (!department) {
      return res.status(404).json({ success: false, error: 'Department not found' });
    }
    
    res.json({ success: true, message: 'Department updated successfully', department });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

// Delete department
router.delete('/departments/:id', async (req, res) => {
  try {
    const { id } = req.params;
    
    const department = await Department.findByIdAndUpdate(
      id, 
      { isActive: false }, 
      { new: true }
    );
    if (!department) {
      return res.status(404).json({ success: false, error: 'Department not found' });
    }
    res.json({
      success: true,
      message: 'Department deactivated successfully',
      department
    });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

// Get all customers
router.get('/customers', async (req, res) => {
  try {
    const { Customer } = await import('./models.js');
    const customers = await Customer.find().sort({ createdAt: -1 });
    
    const customerList = customers.map(c => ({
      _id: c._id,
      name: c.name,
      phone: c.phone,
      current_department_id: c.assignedDepartment,
      status: c.status,
      createdAt: c.createdAt
    }));
    
    res.json({ success: true, customers: customerList });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

// Reassign customer to different department
router.post('/customers/:id/reassign', async (req, res) => {
  try {
    const { Customer } = await import('./models.js');
    const { id } = req.params;
    const { departmentId } = req.body;
    
    // Find department name by ID
    const department = await Department.findById(departmentId);
    if (!department) {
      return res.status(404).json({ success: false, error: 'Department not found' });
    }
    
    const customer = await Customer.findByIdAndUpdate(
      id, 
      { 
        assignedDepartment: department.name,
        status: department.name 
      },
      { new: true }
    );
    
    if (!customer) {
      return res.status(404).json({ success: false, error: 'Customer not found' });
    }
    
    res.json({ 
      success: true, 
      message: 'Customer reassigned successfully',
      customer 
    });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

// Get all staff
router.get('/staff', async (req, res) => {
  try {
    const staff = await Staff.find({ isActive: true }).populate('department').sort({ createdAt: -1 });
    
    const staffList = staff.map(s => ({
      _id: s._id,
      staffId: s.staffId,
      name: s.name,
      username: s.username,
      department: s.department?._id || s.department,
      isActive: s.isActive,
      createdAt: s.createdAt
    }));
    
    res.json({ success: true, staff: staffList });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

// Create new staff member
router.post('/staff', async (req, res) => {
  try {
    const { name, username, password, department } = req.body;
    
    // Check if username already exists
    const existingStaff = await Staff.findOne({ username });
    if (existingStaff) {
      return res.status(400).json({ success: false, error: 'Username already exists' });
    }
    
    // Check if department exists
    const dept = await Department.findById(department);
    if (!dept) {
      return res.status(400).json({ success: false, error: 'Department not found' });
    }
    
    // Hash password
    const hashedPassword = await bcrypt.hash(password, 10);
    
    // Generate staff ID
    const staffCount = await Staff.countDocuments();
    const staffId = `STAFF${(staffCount + 1).toString().padStart(3, '0')}`;
    
    const staff = new Staff({
      staffId,
      name,
      username,
      password: hashedPassword,
      department: department
    });
    
    await staff.save();
    await staff.populate('department');
    
    res.json({ 
      success: true,
      message: 'Staff member created successfully', 
      staff: {
        _id: staff._id,
        staffId: staff.staffId,
        name: staff.name,
        username: staff.username,
        department: staff.department._id
      }
    });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

// Update staff member
router.put('/staff/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const { name, username, department } = req.body;
    
    const updates = { name, username };
    
    if (department) {
      const dept = await Department.findById(department);
      if (!dept) {
        return res.status(400).json({ success: false, error: 'Department not found' });
      }
      updates.department = department;
    }
    
    const staff = await Staff.findByIdAndUpdate(id, updates, { new: true }).populate('department');
    if (!staff) {
      return res.status(404).json({ success: false, error: 'Staff member not found' });
    }
    
    res.json({ 
      success: true,
      message: 'Staff member updated successfully', 
      staff: {
        _id: staff._id,
        staffId: staff.staffId,
        name: staff.name,
        username: staff.username,
        department: staff.department._id
      }
    });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

// Delete staff member
router.delete('/staff/:id', async (req, res) => {
  try {
    const { id } = req.params;
    
    const staff = await Staff.findByIdAndDelete(id);
    
    if (!staff) {
      return res.status(404).json({ success: false, error: 'Staff member not found' });
    }
    
    res.json({ success: true, message: 'Staff member deleted successfully' });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

// Update staff member
router.put('/staff/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const { name, username, password, department } = req.body;
    
    const updateData = { name, username, department };
    
    // Only hash and update password if provided
    if (password) {
      updateData.password = await bcrypt.hash(password, 10);
    }
    
    const staff = await Staff.findByIdAndUpdate(
      id, 
      updateData, 
      { new: true, runValidators: true }
    );
    
    if (!staff) {
      return res.status(404).json({ success: false, error: 'Staff member not found' });
    }
    
    res.json({ 
      success: true, 
      message: 'Staff member updated successfully',
      staff: {
        _id: staff._id,
        staffId: staff.staffId,
        name: staff.name,
        username: staff.username,
        department: staff.department
      }
    });
  } catch (error) {
    if (error.code === 11000) {
      res.status(400).json({ success: false, error: 'Username already exists' });
    } else {
      res.status(500).json({ success: false, error: error.message });
    }
  }
});

export default router;
