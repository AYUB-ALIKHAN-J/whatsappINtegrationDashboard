import express from 'express';
import bcrypt from 'bcrypt';
import jwt from 'jsonwebtoken';
import { Admin, Staff } from './models.js';

const router = express.Router();

// JWT Secret - In production, this should be in environment variables
const JWT_SECRET = process.env.JWT_SECRET || 'your-super-secret-jwt-key-change-in-production';
const JWT_EXPIRES_IN = '7d'; // Token expires in 7 days

// Admin login endpoint
router.post('/admin/login', async (req, res) => {
  try {
    const { username, password } = req.body;

    if (!username || !password) {
      return res.status(400).json({ success: false, message: 'Username and password are required' });
    }

    // Find admin by username
    const admin = await Admin.findOne({ username, isActive: true });
    if (!admin) {
      return res.status(401).json({ success: false, message: 'Invalid credentials' });
    }

    // Check password
    const isValidPassword = await bcrypt.compare(password, admin.password);
    if (!isValidPassword) {
      return res.status(401).json({ success: false, message: 'Invalid credentials' });
    }

    // Generate JWT token
    const token = jwt.sign(
      { 
        userId: admin._id, 
        username: admin.username, 
        role: 'admin' 
      },
      JWT_SECRET,
      { expiresIn: JWT_EXPIRES_IN }
    );

    // Return admin info with token
    res.json({
      success: true,
      message: 'Login successful',
      token,
      user: {
        id: admin._id,
        username: admin.username,
        name: admin.name,
        role: admin.role
      }
    });
  } catch (error) {
    console.error('❌ Admin login error:', error.message);
    res.status(500).json({ success: false, message: 'Login failed' });
  }
});

// Staff login endpoint
router.post('/staff/login', async (req, res) => {
  try {
    const { username, password } = req.body;

    if (!username || !password) {
      return res.status(400).json({ success: false, message: 'Username and password are required' });
    }

    // Find staff by username and populate department
    const staff = await Staff.findOne({ username, isActive: true }).populate('department');
    if (!staff) {
      return res.status(401).json({ success: false, message: 'Invalid credentials' });
    }

    // Check if department is active
    if (!staff.department || !staff.department.isActive) {
      return res.status(401).json({ success: false, message: 'Department inactive' });
    }

    // Check password
    const isValidPassword = await bcrypt.compare(password, staff.password);
    if (!isValidPassword) {
      return res.status(401).json({ success: false, message: 'Invalid credentials' });
    }

    // Generate JWT token
    const token = jwt.sign(
      { 
        userId: staff._id, 
        username: staff.username, 
        role: 'staff',
        departmentId: staff.department._id
      },
      JWT_SECRET,
      { expiresIn: JWT_EXPIRES_IN }
    );

    // Return staff info with token
    res.json({
      success: true,
      message: 'Login successful',
      token,
      user: {
        id: staff._id,
        staffId: staff.staffId,
        username: staff.username,
        name: staff.name,
        role: 'staff',
        department: {
          id: staff.department._id,
          name: staff.department.name
        }
      }
    });
  } catch (error) {
    console.error('❌ Staff login error:', error.message);
    res.status(500).json({ success: false, message: 'Login failed' });
  }
});

// Create initial admin account (for setup)
router.post('/setup/admin', async (req, res) => {
  try {
    const { username, password, name } = req.body;

    if (!username || !password || !name) {
      return res.status(400).json({ success: false, message: 'Username, password, and name are required' });
    }

    // Check if admin already exists
    const existingAdmin = await Admin.findOne({ username });
    if (existingAdmin) {
      return res.status(400).json({ success: false, message: 'Admin with this username already exists' });
    }

    // Hash password
    const saltRounds = 10;
    const hashedPassword = await bcrypt.hash(password, saltRounds);

    // Create admin
    const admin = new Admin({
      username,
      password: hashedPassword,
      name
    });

    await admin.save();

    res.json({
      success: true,
      message: 'Admin account created successfully',
      admin: {
        id: admin._id,
        username: admin.username,
        name: admin.name,
        role: admin.role
      }
    });
  } catch (error) {
    console.error('❌ Admin setup error:', error.message);
    res.status(500).json({ success: false, message: 'Failed to create admin account' });
  }
});

// JWT Middleware for token verification
const verifyToken = (req, res, next) => {
  const authHeader = req.headers.authorization;
  const token = authHeader && authHeader.split(' ')[1]; // Bearer TOKEN

  if (!token) {
    return res.status(401).json({ success: false, message: 'Access token required' });
  }

  try {
    const decoded = jwt.verify(token, JWT_SECRET);
    req.user = decoded;
    next();
  } catch (error) {
    return res.status(403).json({ success: false, message: 'Invalid or expired token' });
  }
};

// Validate token and return fresh user data
router.post('/validate', verifyToken, async (req, res) => {
  try {
    const { userId, role } = req.user;

    if (role === 'admin') {
      // Validate admin
      const admin = await Admin.findById(userId);
      if (!admin || !admin.isActive) {
        return res.status(401).json({ success: false, message: 'Session invalid' });
      }

      res.json({
        success: true,
        message: 'Token valid',
        user: {
          id: admin._id,
          username: admin.username,
          name: admin.name,
          role: admin.role
        }
      });
    } else if (role === 'staff') {
      // Validate staff
      const staff = await Staff.findById(userId).populate('department');
      if (!staff || !staff.isActive) {
        return res.status(401).json({ success: false, message: 'Session invalid' });
      }

      if (!staff.department || !staff.department.isActive) {
        return res.status(401).json({ success: false, message: 'Department inactive' });
      }

      res.json({
        success: true,
        message: 'Token valid',
        user: {
          id: staff._id,
          staffId: staff.staffId,
          username: staff.username,
          name: staff.name,
          role: 'staff',
          department: {
            id: staff.department._id,
            name: staff.department.name
          }
        }
      });
    } else {
      return res.status(401).json({ success: false, message: 'Invalid role' });
    }
  } catch (error) {
    console.error('❌ Token validation error:', error.message);
    res.status(500).json({ success: false, message: 'Validation failed' });
  }
});

// Logout endpoint (for JWT, mainly clears client-side token)
router.post('/logout', verifyToken, (req, res) => {
  // In a stateless JWT system, logout is handled client-side by removing the token
  // If you need server-side token invalidation, you'd implement a token blacklist here
  res.json({
    success: true,
    message: 'Logged out successfully'
  });
});

// Export the verifyToken middleware for use in other routes
export { verifyToken };

export default router;
