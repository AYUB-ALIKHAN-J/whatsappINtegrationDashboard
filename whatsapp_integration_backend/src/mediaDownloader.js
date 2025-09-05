import axios from 'axios';

/**
 * Download media from WhatsApp Cloud API using media ID
 * @param {string} mediaId - WhatsApp media ID
 * @returns {Promise<{buffer: Buffer, mimeType: string, fileName: string}>}
 */
export async function downloadWhatsAppMedia(mediaId) {
  try {
    const token = process.env.WHATSAPP_TOKEN;
    
    if (!token) {
      throw new Error('WhatsApp token not configured');
    }

    // Step 1: Get media URL from WhatsApp API
    const mediaResponse = await axios.get(
      `https://graph.facebook.com/v17.0/${mediaId}`,
      {
        headers: {
          'Authorization': `Bearer ${token}`
        }
      }
    );

    const mediaUrl = mediaResponse.data.url;
    const mimeType = mediaResponse.data.mime_type;
    const fileName = mediaResponse.data.filename || `media_${mediaId}`;

    // Step 2: Download the actual media file
    const fileResponse = await axios.get(mediaUrl, {
      headers: {
        'Authorization': `Bearer ${token}`
      },
      responseType: 'arraybuffer'
    });

    const buffer = Buffer.from(fileResponse.data);

    console.log(`Media downloaded successfully: ${mediaId}, Type: ${mimeType}, Size: ${buffer.length} bytes`);

    return {
      buffer,
      mimeType,
      fileName
    };

  } catch (error) {
    console.error('Error downloading media:', error.response?.data || error.message);
    throw new Error(`Failed to download media: ${error.message}`);
  }
}

/**
 * Create a route to serve downloaded media files
 * @param {string} customerId - Customer ID
 * @param {string} messageId - Message ID
 * @returns {string} - Media URL endpoint
 */
export function createMediaUrl(customerId, messageId) {
  return `/api/media/${customerId}/${messageId}`;
}
