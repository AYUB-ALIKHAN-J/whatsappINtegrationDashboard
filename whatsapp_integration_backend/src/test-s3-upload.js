import dotenv from 'dotenv';
import { uploadMediaToS3, validateS3Config } from './s3Utils.js';

dotenv.config();

console.log('🧪 Testing S3 Upload Functionality...');

// Validate S3 configuration
if (!validateS3Config()) {
  console.error('❌ S3 configuration is invalid');
  process.exit(1);
}

console.log('✅ S3 Configuration is valid');

// Create a test image buffer
const testImageData = Buffer.from('data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8/5+hHgAHggJ/PchI7wAAAABJRU5ErkJggg==', 'base64');

async function testS3Upload() {
  try {
    console.log('📤 Testing S3 upload...');
    
    const result = await uploadMediaToS3(
      testImageData,
      'test-image.png',
      'image/png',
      '+918637629175',
      'test-message-123'
    );
    
    console.log('✅ S3 Upload successful!');
    console.log('🔗 S3 URL:', result.s3Url);
    console.log('🔑 S3 Key:', result.s3Key);
    console.log('📊 File Size:', result.fileSize, 'bytes');
    
  } catch (error) {
    console.error('❌ S3 Upload failed:');
    console.error('Error message:', error.message);
    console.error('Full error:', error);
  }
}

testS3Upload();
