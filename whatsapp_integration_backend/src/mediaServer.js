import express from 'express';
import { generateSignedUrl } from './s3Utils.js';
import { Customer } from './models.js';

const router = express.Router();

/**
 * Serve media files with authentication and signed URLs
 * Route: GET /api/media/:phone/:messageId
 */
router.get('/:phone/:messageId', async (req, res) => {
  try {
    const { phone, messageId } = req.params;
    
    console.log(`📁 Media request: ${phone}/${messageId}`);
    
    // Find the customer and message
    const customer = await Customer.findOne({ phone }).lean();
    
    if (!customer) {
      return res.status(404).json({ error: 'Customer not found' });
    }
    
    // Find the specific message
    const message = customer.messages.find(msg => 
      msg.messageId === messageId || msg._id.toString() === messageId
    );
    
    if (!message) {
      return res.status(404).json({ error: 'Message not found' });
    }
    
    // Check if message has media
    if (!message.s3Url || !message.s3Key) {
      return res.status(404).json({ error: 'No media file found for this message' });
    }
    
    // Generate signed URL with 1 hour expiration
    try {
      const signedUrl = await generateSignedUrl(message.s3Key, 3600);
      
      // Return signed URL for direct access
      return res.json({
        success: true,
        signedUrl,
        fileName: message.fileName,
        mimeType: message.mimeType,
        fileSize: message.fileSize,
        expiresIn: 3600, // 1 hour
        type: message.type,
      });
      
    } catch (s3Error) {
      console.error('❌ Failed to generate signed URL:', s3Error);
      return res.status(500).json({ error: 'Failed to access media file' });
    }
    
  } catch (error) {
    console.error('❌ Media serving error:', error);
    return res.status(500).json({ error: 'Internal server error' });
  }
});

/**
 * Get media info without generating signed URL
 * Route: GET /api/media/info/:phone/:messageId
 */
router.get('/info/:phone/:messageId', async (req, res) => {
  try {
    const { phone, messageId } = req.params;
    
    // Find the customer and message
    const customer = await Customer.findOne({ phone }).lean();
    
    if (!customer) {
      return res.status(404).json({ error: 'Customer not found' });
    }
    
    // Find the specific message
    const message = customer.messages.find(msg => 
      msg.messageId === messageId || msg._id.toString() === messageId
    );
    
    if (!message) {
      return res.status(404).json({ error: 'Message not found' });
    }
    
    // Check if message has media
    if (!message.s3Url || !message.s3Key) {
      return res.status(404).json({ error: 'No media file found for this message' });
    }
    
    return res.json({
      success: true,
      fileName: message.fileName,
      mimeType: message.mimeType,
      fileSize: message.fileSize,
      type: message.type,
      caption: message.caption,
      hasMedia: true,
    });
    
  } catch (error) {
    console.error('❌ Media info error:', error);
    return res.status(500).json({ error: 'Internal server error' });
  }
});

/**
 * Redirect to S3 signed URL (for direct browser access)
 * Route: GET /api/media/direct/:phone/:messageId
 */
router.get('/direct/:phone/:messageId', async (req, res) => {
  try {
    const { phone, messageId } = req.params;
    
    // Find the customer and message
    const customer = await Customer.findOne({ phone }).lean();
    
    if (!customer) {
      return res.status(404).json({ error: 'Customer not found' });
    }
    
    // Find the specific message
    const message = customer.messages.find(msg => 
      msg.messageId === messageId || msg._id.toString() === messageId
    );
    
    if (!message) {
      return res.status(404).json({ error: 'Message not found' });
    }
    
    // Check if message has media
    if (!message.s3Url || !message.s3Key) {
      return res.status(404).json({ error: 'No media file found for this message' });
    }
    
    // Generate signed URL and redirect
    try {
      const signedUrl = await generateSignedUrl(message.s3Key, 3600);
      
      // Set proper headers for the file type
      if (message.fileName) {
        res.set('Content-Disposition', `inline; filename="${message.fileName}"`);
      }
      
      if (message.mimeType) {
        res.set('Content-Type', message.mimeType);
      }
      
      // Redirect to signed URL
      return res.redirect(signedUrl);
      
    } catch (s3Error) {
      console.error('❌ Failed to generate signed URL for redirect:', s3Error);
      return res.status(500).json({ error: 'Failed to access media file' });
    }
    
  } catch (error) {
    console.error('❌ Media redirect error:', error);
    return res.status(500).json({ error: 'Internal server error' });
  }
});

/**
 * Generate temporary signed URLs for multiple media files
 * Route: POST /api/media/batch-urls
 */
router.post('/batch-urls', async (req, res) => {
  try {
    const { mediaRequests } = req.body; // Array of {phone, messageId}
    
    if (!Array.isArray(mediaRequests) || mediaRequests.length === 0) {
      return res.status(400).json({ error: 'mediaRequests array is required' });
    }
    
    if (mediaRequests.length > 20) {
      return res.status(400).json({ error: 'Maximum 20 media requests per batch' });
    }
    
    const results = [];
    
    for (const request of mediaRequests) {
      const { phone, messageId } = request;
      
      try {
        // Find the customer and message
        const customer = await Customer.findOne({ phone }).lean();
        
        if (!customer) {
          results.push({ phone, messageId, error: 'Customer not found' });
          continue;
        }
        
        // Find the specific message
        const message = customer.messages.find(msg => 
          msg.messageId === messageId || msg._id.toString() === messageId
        );
        
        if (!message) {
          results.push({ phone, messageId, error: 'Message not found' });
          continue;
        }
        
        // Check if message has media
        if (!message.s3Url || !message.s3Key) {
          results.push({ phone, messageId, error: 'No media file found' });
          continue;
        }
        
        // Generate signed URL
        const signedUrl = await generateSignedUrl(message.s3Key, 3600);
        
        results.push({
          phone,
          messageId,
          success: true,
          signedUrl,
          fileName: message.fileName,
          mimeType: message.mimeType,
          fileSize: message.fileSize,
          type: message.type,
        });
        
      } catch (error) {
        results.push({ phone, messageId, error: error.message });
      }
    }
    
    return res.json({ success: true, results });
    
  } catch (error) {
    console.error('❌ Batch media URLs error:', error);
    return res.status(500).json({ error: 'Internal server error' });
  }
});

export default router;
