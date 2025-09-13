
import mongoose from 'mongoose';

const messageSchema = new mongoose.Schema({
  sender: String, // 'customer' or staff ID (e.g., 'staff_john_welcome')
  senderName: String, // Display name for staff (e.g., 'John Doe')
  senderType: { type: String, enum: ['customer', 'staff'], required: true },
  text: String, // Text content
  type: { type: String, enum: ['text', 'image', 'document', 'audio', 'video', 'system'], default: 'text' },
  
  // File-related fields
  fileId: String, // WhatsApp media ID
  fileName: String, // Original filename for documents
  caption: String, // Caption for media files
  mimeType: String, // MIME type of the file
  fileUrl: String, // Downloaded file URL (if stored locally) - DEPRECATED
  
  // S3 fields (NEW)
  s3Url: String, // S3 public URL
  s3Key: String, // S3 object key for management
  fileSize: Number, // File size in bytes
  
  timestamp: { type: Date, default: Date.now },
  department: String, // Dynamic department name
  messageId: String, // WhatsApp message ID for tracking
  
  // Message status
  delivered: { type: Boolean, default: false },
  read: { type: Boolean, default: false },
});

const customerSchema = new mongoose.Schema({
  name: String,
  phone: { type: String, unique: true, required: true },
  status: String, // Dynamic status based on departments
  assignedDepartment: String, // Dynamic department name
  messages: [messageSchema],
  createdAt: { type: Date, default: Date.now },
  updatedAt: { type: Date, default: Date.now },
});



// Update the updatedAt field on save
customerSchema.pre('save', function(next) {
  this.updatedAt = Date.now();
  next();
});

// Centralized messages collection for chat and media (single definition, after all schemas)
const messageSchemaCentral = new mongoose.Schema({
  chat_id: { type: String, required: true }, // Conversation or customer ID
  from: { type: String, required: true },
  to: { type: String, required: true },
  timestamp: { type: Date, default: Date.now },
  type: { type: String, required: true }, // text, image, document, system, etc.
  message: { type: String }, // Text content
  
  // S3 fields for media (NEW)
  s3Url: { type: String }, // S3 public URL
  s3Key: { type: String }, // S3 object key for management
  fileSize: { type: Number }, // File size in bytes
  file_type: { type: String }, // MIME type (optional)
  
  media_url: { type: String }, // External URL (optional) - DEPRECATED
  status: { type: String, default: 'sent' }, // sent, delivered, read
  whatsapp_message_id: { type: String },
});

export const Message = mongoose.model('Message', messageSchemaCentral);

// Department schema - simplified
const departmentSchema = new mongoose.Schema({
  name: { type: String, unique: true, required: true }, // Department name
  order: { type: Number, required: true }, // Workflow order
  isActive: { type: Boolean, default: true },
  createdAt: { type: Date, default: Date.now }
});

// Staff schema - simplified with auto-generated staffId
const staffSchema = new mongoose.Schema({
  staffId: { type: String, unique: true, required: true }, // Auto-generated ID
  name: { type: String, required: true }, // Full name
  username: { type: String, unique: true, required: true }, // Login username
  password: { type: String, required: true }, // Hashed password
  department: { type: mongoose.Schema.Types.ObjectId, ref: 'Department', required: true }, // What department
  isActive: { type: Boolean, default: true },
  createdAt: { type: Date, default: Date.now },
});

// Admin schema for admin authentication
const adminSchema = new mongoose.Schema({
  username: { type: String, unique: true, required: true }, // Admin username
  password: { type: String, required: true }, // Hashed password
  name: { type: String, required: true }, // Admin name
  role: { type: String, default: 'admin' }, // Role identifier
  isActive: { type: Boolean, default: true },
  createdAt: { type: Date, default: Date.now },
});

export const Customer = mongoose.model('Customer', customerSchema);
export const Staff = mongoose.model('Staff', staffSchema);
export const Department = mongoose.model('Department', departmentSchema);
export const Admin = mongoose.model('Admin', adminSchema);
