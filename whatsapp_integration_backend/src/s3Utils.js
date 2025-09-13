import { S3Client, PutObjectCommand, DeleteObjectCommand, GetObjectCommand } from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import dotenv from 'dotenv';

// Load environment variables
dotenv.config();

// Initialize S3 client
const s3Client = new S3Client({
  region: process.env.AWS_REGION,
  credentials: {
    accessKeyId: process.env.AWS_ACCESS_KEY_ID,
    secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY,
  },
});

const BUCKET_NAME = process.env.AWS_BUCKET_NAME;

/**
 * Upload media file to S3
 * @param {Buffer} buffer - File buffer data
 * @param {string} fileName - Original file name
 * @param {string} mimeType - MIME type of the file
 * @param {string} phone - Customer phone number
 * @param {string} messageId - Message ID for unique naming
 * @returns {Promise<{s3Url: string, s3Key: string}>}
 */
export async function uploadMediaToS3(buffer, fileName, mimeType, phone, messageId) {
  try {
    // Generate unique file key: phone/year/month/messageId_timestamp_originalname
    const now = new Date();
    const year = now.getFullYear();
    const month = String(now.getMonth() + 1).padStart(2, '0');
    const timestamp = now.getTime();
    
    // Clean phone number (remove + and special characters)
    const cleanPhone = phone.replace(/[+\-\s]/g, '');
    
    // Get file extension from original name or mime type
    const fileExtension = getFileExtension(fileName, mimeType);
    
    // Create unique S3 key
    const s3Key = `whatsapp-media/${cleanPhone}/${year}/${month}/${messageId}_${timestamp}${fileExtension}`;
    
    // Upload parameters
    const uploadParams = {
      Bucket: BUCKET_NAME,
      Key: s3Key,
      Body: buffer,
      ContentType: mimeType,
      // Add metadata for easier management
      Metadata: {
        'original-filename': fileName || 'unknown',
        'phone': cleanPhone,
        'message-id': messageId,
        'upload-timestamp': timestamp.toString(),
      },
      // Set cache control for better performance
      CacheControl: 'max-age=31536000', // Cache for 1 year
    };

    // Upload to S3
    const command = new PutObjectCommand(uploadParams);
    await s3Client.send(command);

    // Return S3 URL and key
    const s3Url = `https://${BUCKET_NAME}.s3.${process.env.AWS_REGION}.amazonaws.com/${s3Key}`;
    
    console.log(`✅ Media uploaded to S3: ${s3Key} (${(buffer.length / 1024).toFixed(1)}KB)`);
    
    return {
      s3Url,
      s3Key,
      fileSize: buffer.length,
    };

  } catch (error) {
    console.error('❌ S3 upload error:', error);
    throw new Error(`Failed to upload media to S3: ${error.message}`);
  }
}

/**
 * Generate signed URL for secure access to S3 media
 * @param {string} s3Key - S3 object key
 * @param {number} expiresIn - URL expiration time in seconds (default 1 hour)
 * @returns {Promise<string>} Signed URL
 */
export async function generateSignedUrl(s3Key, expiresIn = 3600) {
  try {
    const command = new GetObjectCommand({
      Bucket: BUCKET_NAME,
      Key: s3Key,
    });

    const signedUrl = await getSignedUrl(s3Client, command, { expiresIn });
    return signedUrl;

  } catch (error) {
    console.error('❌ S3 signed URL generation error:', error);
    throw new Error(`Failed to generate signed URL: ${error.message}`);
  }
}

/**
 * Delete media file from S3
 * @param {string} s3Key - S3 object key
 * @returns {Promise<boolean>}
 */
export async function deleteMediaFromS3(s3Key) {
  try {
    const command = new DeleteObjectCommand({
      Bucket: BUCKET_NAME,
      Key: s3Key,
    });

    await s3Client.send(command);
    console.log(`🗑️ Media deleted from S3: ${s3Key}`);
    return true;

  } catch (error) {
    console.error('❌ S3 delete error:', error);
    throw new Error(`Failed to delete media from S3: ${error.message}`);
  }
}

/**
 * Extract S3 key from S3 URL
 * @param {string} s3Url - Full S3 URL
 * @returns {string} S3 key
 */
export function extractS3KeyFromUrl(s3Url) {
  try {
    const url = new URL(s3Url);
    return url.pathname.substring(1); // Remove leading slash
  } catch (error) {
    console.error('❌ Failed to extract S3 key from URL:', s3Url, error.message);
    throw new Error(`Invalid S3 URL format: ${s3Url}`);
  }
}

/**
 * Get file extension from filename or mime type
 * @param {string} fileName - Original file name
 * @param {string} mimeType - MIME type
 * @returns {string} File extension with dot
 */
function getFileExtension(fileName, mimeType) {
  // Try to get extension from filename first
  if (fileName && fileName.includes('.')) {
    const ext = fileName.split('.').pop();
    return `.${ext}`;
  }
  
  // Fallback to mime type mapping
  const mimeToExt = {
    'image/jpeg': '.jpg',
    'image/jpg': '.jpg',
    'image/png': '.png',
    'image/gif': '.gif',
    'image/webp': '.webp',
    'audio/mpeg': '.mp3',
    'audio/mp4': '.mp4',
    'audio/ogg': '.ogg',
    'audio/wav': '.wav',
    'audio/aac': '.aac',
    'video/mp4': '.mp4',
    'video/quicktime': '.mov',
    'video/x-msvideo': '.avi',
    'application/pdf': '.pdf',
    'application/msword': '.doc',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document': '.docx',
    'application/vnd.ms-excel': '.xls',
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet': '.xlsx',
    'text/plain': '.txt',
    'application/zip': '.zip',
    'application/x-rar-compressed': '.rar',
  };
  
  return mimeToExt[mimeType] || '';
}

/**
 * Validate S3 configuration
 * @returns {boolean}
 */
export function validateS3Config() {
  const requiredEnvVars = ['AWS_ACCESS_KEY_ID', 'AWS_SECRET_ACCESS_KEY', 'AWS_REGION', 'AWS_BUCKET_NAME'];
  const missing = requiredEnvVars.filter(envVar => !process.env[envVar]);
  
  if (missing.length > 0) {
    console.error('❌ Missing AWS S3 configuration:', missing.join(', '));
    return false;
  }
  
  // Debug: Show bucket name
  console.log(`🪣 S3 Bucket: ${process.env.AWS_BUCKET_NAME}`);
  console.log('✅ AWS S3 configuration validated');
  return true;
}

/**
 * Test S3 connection by attempting to list bucket
 * @returns {Promise<boolean>}
 */
export async function testS3Connection() {
  try {
    // Debug: Check if bucket name is available
    if (!BUCKET_NAME) {
      console.error('❌ S3 connection test failed: BUCKET_NAME is undefined');
      console.error('Environment AWS_BUCKET_NAME:', process.env.AWS_BUCKET_NAME);
      return false;
    }
    
    console.log(`🧪 Testing S3 connection to bucket: ${BUCKET_NAME}`);
    
    // Try to put a small test object
    const testKey = `test-connection-${Date.now()}.txt`;
    const testData = Buffer.from('S3 connection test');
    
    const putCommand = new PutObjectCommand({
      Bucket: BUCKET_NAME,
      Key: testKey,
      Body: testData,
      ContentType: 'text/plain',
    });
    
    await s3Client.send(putCommand);
    
    // Clean up test file
    const deleteCommand = new DeleteObjectCommand({
      Bucket: BUCKET_NAME,
      Key: testKey,
    });
    
    await s3Client.send(deleteCommand);
    
    console.log('✅ S3 connection test successful');
    return true;
    
  } catch (error) {
    console.error('❌ S3 connection test failed:', error.message);
    console.error('Bucket name being used:', BUCKET_NAME);
    return false;
  }
}
