// Script to normalize department names in MongoDB for both departments and customers
// Usage: node normalizeDepartments.js (run in your backend folder with MongoDB connection)

import mongoose from 'mongoose';
import { Department, Customer } from './src/models.js';

const MONGO_URI = 'mongodb://localhost:27017/dhanam_finance'; // Change if needed

async function normalizeDepartments() {
  await mongoose.connect(MONGO_URI);

  // Normalize department names to Title Case (e.g., Welcome, Process, Approval)
  const departments = await Department.find();
  for (const dept of departments) {
    const titleCase = dept.name.charAt(0).toUpperCase() + dept.name.slice(1).toLowerCase();
    if (dept.name !== titleCase) {
      console.log(`Updating department: ${dept.name} -> ${titleCase}`);
      dept.name = titleCase;
      await dept.save();
    }
  }

  // Update all customers' status and assignedDepartment to match Title Case
  const customers = await Customer.find();
  for (const cust of customers) {
    let changed = false;
    if (cust.status) {
      const titleCase = cust.status.charAt(0).toUpperCase() + cust.status.slice(1).toLowerCase();
      if (cust.status !== titleCase) {
        cust.status = titleCase;
        changed = true;
      }
    }
    if (cust.assignedDepartment) {
      const titleCase = cust.assignedDepartment.charAt(0).toUpperCase() + cust.assignedDepartment.slice(1).toLowerCase();
      if (cust.assignedDepartment !== titleCase) {
        cust.assignedDepartment = titleCase;
        changed = true;
      }
    }
    if (changed) {
      console.log(`Updating customer: ${cust.name} (${cust.phone})`);
      await cust.save();
    }
  }

  await mongoose.disconnect();
  console.log('Normalization complete.');
}

normalizeDepartments().catch(console.error);
