// Script to add a test customer to the database
import mongoose from 'mongoose';
import { Customer } from './src/models.js';

const MONGO_URI = process.env.MONGO_URI || 'mongodb://localhost:27017/dhanam_finance';

async function addTestCustomer() {
  await mongoose.connect(MONGO_URI);
  const customer = new Customer({
    name: 'Test User',
    phone: '9999999999',
    status: 'Welcome',
    assignedDepartment: 'welcome',
    messages: []
  });
  await customer.save();
  console.log('Test customer added:', customer);
  await mongoose.disconnect();
}

addTestCustomer().catch(console.error);
