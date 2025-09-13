import dotenv from 'dotenv';
import mongoose from 'mongoose';

dotenv.config();

console.log('🚀 Testing MongoDB connection...');
console.log(`📋 MongoDB URI configured: ${!!process.env.MONGODB_URI}`);

mongoose.connect(process.env.MONGODB_URI, {
  useNewUrlParser: true,
  useUnifiedTopology: true,
})
.then(() => {
  console.log('✅ MongoDB connected successfully');
  console.log('✨ Connection test passed - server should work fine');
  process.exit(0);
})
.catch(err => {
  console.error('❌ MongoDB connection error:', err);
  process.exit(1);
});
