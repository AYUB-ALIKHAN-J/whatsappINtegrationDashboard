import mongoose from 'mongoose';
import { Department, Staff, Admin } from './models.js';
import bcrypt from 'bcrypt';
import dotenv from 'dotenv';

dotenv.config();

async function setupInitialData() {
  try {
    await mongoose.connect(process.env.MONGODB_URI);
    console.log('Connected to MongoDB');

    // Create default admin account
    const adminExists = await Admin.findOne({ username: 'admin' });
    if (!adminExists) {
      const hashedPassword = await bcrypt.hash('admin123', 10);
      await new Admin({
        username: 'admin',
        password: hashedPassword,
        name: 'System Administrator'
      }).save();
      console.log('Created default admin account: admin/admin123');
    }

    // Create default departments
    const departments = [
      { name: 'Welcome', displayName: 'Welcome Team', description: 'First contact with customers', order: 1 },
      { name: 'Process', displayName: 'Process Team', description: 'Handle customer requests', order: 2 },
      { name: 'Approval', displayName: 'Approval Team', description: 'Final approval stage', order: 3 }
    ];

    for (const dept of departments) {
      const existing = await Department.findOne({ name: dept.name });
      if (!existing) {
        await new Department(dept).save();
        console.log(`Created department: ${dept.name}`);
      }
    }

    console.log('\nSetup complete!');
    console.log('\nDefault admin credentials:');
    console.log('Admin: username=admin, password=admin123');

  } catch (error) {
    console.error('Setup error:', error);
  } finally {
    await mongoose.disconnect();
  }
}

setupInitialData();
