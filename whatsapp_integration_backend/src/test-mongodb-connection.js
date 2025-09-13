import mongoose from 'mongoose';
import dotenv from 'dotenv';

dotenv.config();

console.log('🧪 Testing MongoDB Connection...');
console.log('📋 URI configured:', !!process.env.MONGODB_URI);
console.log('🔗 Attempting to connect...');

mongoose.connect(process.env.MONGODB_URI)
.then(() => {
  console.log('✅ MongoDB connection successful!');
  console.log('📊 Database:', mongoose.connection.db.databaseName);
  process.exit(0);
})
.catch((error) => {
  console.error('❌ MongoDB connection failed:');
  console.error('Error code:', error.code);
  console.error('Error message:', error.message);
  
  if (error.code === 'ESERVFAIL') {
    console.log('\n🔍 DNS Resolution Issue Detected:');
    console.log('- Check your internet connection');
    console.log('- MongoDB Atlas cluster might be unreachable');
    console.log('- Try using a different network or VPN');
  }
  
  process.exit(1);
});

// Add timeout
setTimeout(() => {
  console.log('⏰ Connection timeout after 30 seconds');
  process.exit(1);
}, 30000);
