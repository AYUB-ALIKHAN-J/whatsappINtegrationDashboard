import dotenv from 'dotenv';

console.log('🚀 Loading environment variables...');
dotenv.config();

console.log('📋 Environment check:');
console.log(`- NODE_ENV: ${process.env.NODE_ENV || 'development'}`);
console.log(`- PORT: ${process.env.PORT || 3000}`);
console.log(`- MONGODB_URI: ${process.env.MONGODB_URI ? 'Configured' : 'Missing'}`);
console.log(`- WHATSAPP_TOKEN: ${process.env.WHATSAPP_TOKEN ? 'Configured' : 'Missing'}`);
console.log(`- AWS_ACCESS_KEY_ID: ${process.env.AWS_ACCESS_KEY_ID ? 'Configured' : 'Missing'}`);
console.log(`- AWS_SECRET_ACCESS_KEY: ${process.env.AWS_SECRET_ACCESS_KEY ? 'Configured' : 'Missing'}`);
console.log(`- AWS_REGION: ${process.env.AWS_REGION || 'Missing'}`);
console.log(`- AWS_BUCKET_NAME: ${process.env.AWS_BUCKET_NAME || 'Missing'}`);

console.log('\n🔧 Testing S3 utilities...');
import('./s3Utils.js').then(async ({ validateS3Config, testS3Connection }) => {
  const s3Valid = validateS3Config();
  console.log(`S3 Configuration: ${s3Valid ? 'Valid' : 'Invalid'}`);
  
  if (s3Valid) {
    try {
      const s3Connected = await testS3Connection();
      console.log(`S3 Connection: ${s3Connected ? 'Success' : 'Failed'}`);
    } catch (error) {
      console.error('S3 Connection Error:', error.message);
    }
  }
}).catch(error => {
  console.error('S3 Utils Error:', error);
});

console.log('\n✅ Environment test completed');
