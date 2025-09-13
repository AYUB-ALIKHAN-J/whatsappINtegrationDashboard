import { Customer } from './models.js';

export class ChatManager {
  
  // Get all customer chats (like WhatsApp chat list)
  static async getChatList(department = null) {
    try {
      const filter = department ? { assignedDepartment: department } : {};
      
      const customers = await Customer.find(filter)
        .select('name phone assignedDepartment messages createdAt updatedAt')
        .lean();
      
      const chatList = customers.map(customer => {
        const messages = customer.messages || [];
        const lastMessage = messages.length > 0 ? messages[messages.length - 1] : null;
        const unreadCount = messages.filter(msg => 
          msg.senderType === 'customer' && !msg.read
        ).length;
        
        return {
          phone: customer.phone,
          name: customer.name,
          department: customer.assignedDepartment,
          lastMessage: lastMessage ? {
            text: lastMessage.text || `${lastMessage.type} file`,
            type: lastMessage.type,
            timestamp: lastMessage.timestamp,
            sender: lastMessage.senderType
          } : null,
          unreadCount,
          totalMessages: messages.length,
          lastActive: customer.updatedAt
        };
      });
      
      // Sort by last activity (most recent first)
      return chatList.sort((a, b) => new Date(b.lastActive) - new Date(a.lastActive));
      
    } catch (error) {
      throw new Error(`Failed to get chat list: ${error.message}`);
    }
  }
  
  // Get full conversation for a specific customer (like opening a WhatsApp chat)
  static async getConversation(phone, limit = 50, offset = 0) {
    try {
      const customer = await Customer.findOne({ phone }).lean();
      
      if (!customer) {
        return {
          customer: null,
          messages: [],
          hasMore: false,
          total: 0
        };
      }
      
      const totalMessages = customer.messages.length;
      const messages = customer.messages
        .slice(-limit - offset, totalMessages - offset) // Get recent messages with pagination
        .reverse(); // Most recent first
      
      const formattedMessages = messages.map(msg => ({
        id: msg._id,
        messageId: msg.messageId,
        sender: msg.sender,
        senderName: msg.senderName,
        senderType: msg.senderType,
        text: msg.text,
        type: msg.type,
        fileId: msg.fileId,
        fileName: msg.fileName,
        caption: msg.caption,
        mimeType: msg.mimeType,
        
        // S3 fields for media files
        s3Url: msg.s3Url,
        s3Key: msg.s3Key,
        fileSize: msg.fileSize,
        hasMedia: !!(msg.s3Url && msg.s3Key),
        
        // Media access endpoint
        mediaEndpoint: msg.s3Url ? `/api/media/${customer.phone}/${msg.messageId || msg._id}` : null,
        
        timestamp: msg.timestamp,
        department: msg.department,
        delivered: msg.delivered,
        read: msg.read
      }));
      
      return {
        customer: {
          name: customer.name,
          phone: customer.phone,
          department: customer.assignedDepartment,
          status: customer.status,
          createdAt: customer.createdAt
        },
        messages: formattedMessages,
        hasMore: totalMessages > (limit + offset),
        total: totalMessages,
        unreadCount: customer.messages.filter(msg => 
          msg.senderType === 'customer' && !msg.read
        ).length
      };
      
    } catch (error) {
      throw new Error(`Failed to get conversation: ${error.message}`);
    }
  }
  
  // Mark messages as read (when staff opens the chat)
  static async markAsRead(phone, messageIds = null) {
    try {
      const customer = await Customer.findOne({ phone });
      if (!customer) {
        throw new Error('Customer not found');
      }
      
      if (messageIds) {
        // Mark specific messages as read
        customer.messages.forEach(msg => {
          if (messageIds.includes(msg._id.toString()) && msg.senderType === 'customer') {
            msg.read = true;
          }
        });
      } else {
        // Mark all customer messages as read
        customer.messages.forEach(msg => {
          if (msg.senderType === 'customer') {
            msg.read = true;
          }
        });
      }
      
      await customer.save();
      return { success: true, message: 'Messages marked as read' };
      
    } catch (error) {
      throw new Error(`Failed to mark messages as read: ${error.message}`);
    }
  }
  
  // Get chat statistics
  static async getChatStats(phone = null) {
    try {
      if (phone) {
        // Stats for specific customer
        const customer = await Customer.findOne({ phone }).lean();
        if (!customer) return null;
        
        const messages = customer.messages || [];
        return {
          phone: customer.phone,
          name: customer.name,
          totalMessages: messages.length,
          customerMessages: messages.filter(m => m.senderType === 'customer').length,
          staffMessages: messages.filter(m => m.senderType === 'staff').length,
          unreadMessages: messages.filter(m => m.senderType === 'customer' && !m.read).length,
          firstMessage: messages.length > 0 ? messages[0].timestamp : null,
          lastMessage: messages.length > 0 ? messages[messages.length - 1].timestamp : null,
          messageTypes: {
            text: messages.filter(m => m.type === 'text').length,
            image: messages.filter(m => m.type === 'image').length,
            document: messages.filter(m => m.type === 'document').length,
            audio: messages.filter(m => m.type === 'audio').length,
            video: messages.filter(m => m.type === 'video').length
          }
        };
      } else {
        // Overall stats
        const customers = await Customer.find({}).lean();
        const totalCustomers = customers.length;
        const totalMessages = customers.reduce((sum, c) => sum + (c.messages?.length || 0), 0);
        const unreadCount = customers.reduce((sum, c) => 
          sum + (c.messages?.filter(m => m.senderType === 'customer' && !m.read).length || 0), 0
        );
        
        return {
          totalCustomers,
          totalMessages,
          unreadCount,
          departmentStats: {
            Welcome: customers.filter(c => c.assignedDepartment === 'Welcome').length,
            Process: customers.filter(c => c.assignedDepartment === 'Process').length,
            Approval: customers.filter(c => c.assignedDepartment === 'Approval').length
          }
        };
      }
    } catch (error) {
      throw new Error(`Failed to get chat stats: ${error.message}`);
    }
  }
  
  // Search messages across all chats or specific chat
  static async searchMessages(query, phone = null, limit = 20) {
    try {
      const filter = phone ? { phone } : {};
      const customers = await Customer.find(filter).lean();
      
      const results = [];
      
      customers.forEach(customer => {
        const matchingMessages = customer.messages.filter(msg => 
          msg.text && msg.text.toLowerCase().includes(query.toLowerCase())
        );
        
        matchingMessages.forEach(msg => {
          results.push({
            phone: customer.phone,
            customerName: customer.name,
            message: {
              id: msg._id,
              text: msg.text,
              senderType: msg.senderType,
              senderName: msg.senderName,
              timestamp: msg.timestamp,
              department: msg.department
            }
          });
        });
      });
      
      // Sort by timestamp (most recent first) and limit results
      return results
        .sort((a, b) => new Date(b.message.timestamp) - new Date(a.message.timestamp))
        .slice(0, limit);
        
    } catch (error) {
      throw new Error(`Failed to search messages: ${error.message}`);
    }
  }
}
