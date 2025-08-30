import express from 'express';
import { Staff, Department } from './models.js';
import bcrypt from 'bcrypt';

const router = express.Router();

// Staff login endpoint
router.post('/login', async (req, res) => {
  try {
    const { username, password } = req.body;
    
    // Find staff by username and populate department
    const staff = await Staff.findOne({ username, isActive: true }).populate('department');
    
    if (!staff) {
      return res.status(401).json({ success: false, error: 'Invalid credentials' });
    }
    
    // Check password
    const isValidPassword = await bcrypt.compare(password, staff.password);
    if (!isValidPassword) {
      return res.status(401).json({ success: false, error: 'Invalid credentials' });
    }
    
    // Return staff info without password
    res.json({
      success: true,
      message: 'Login successful',
      staff: {
        id: staff._id,
        staffId: staff.staffId,
        name: staff.name,
        username: staff.username,
        department: staff.department.name,
        departmentDisplay: staff.department.displayName
      }
    });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

// Get staff members (for admin use)
router.get('/', async (req, res) => {
  try {
    const { department } = req.query;
    
    const filter = { isActive: true };
    if (department) {
      const dept = await Department.findOne({ name: department });
      if (dept) {
        filter.department = dept._id;
      }
    }
    
    const staff = await Staff.find(filter).populate('department').sort({ createdAt: -1 });
    
    const staffList = staff.map(s => ({
      id: s._id,
      staffId: s.staffId,
      name: s.name,
      username: s.username,
      department: s.department.name,
      departmentDisplay: s.department.displayName,
      isActive: s.isActive,
      createdAt: s.createdAt
    }));
    
    res.json(staffList);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

export default router;
