import { WebSocketServer } from 'ws';

class WebSocketManager {
  constructor(port = 8001) {
    // Create WebSocket server on separate port
    this.wss = new WebSocketServer({ port, path: '/ws' });
    this.clients = new Map(); // Store client connections with metadata
    
    console.log(`🔌 WebSocket server started on port ${port}`);
    
    this.wss.on('connection', (ws, req) => {
      console.log('🔌 WebSocket client connected');
      
      // Handle client authentication and department assignment
      ws.on('message', (message) => {
        try {
          const data = JSON.parse(message);
          
          if (data.type === 'auth') {
            // Store client information for targeted updates
            this.clients.set(ws, {
              userId: data.userId,
              department: data.department,
              role: data.role
            });
            console.log(`✅ Client authenticated: ${data.userId} (${data.department})`);
          }
        } catch (error) {
          console.error('❌ WebSocket message parsing error:', error);
        }
      });
      
      ws.on('close', () => {
        this.clients.delete(ws);
        console.log('🔌 WebSocket client disconnected');
      });
      
      ws.on('error', (error) => {
        console.error('❌ WebSocket error:', error);
        this.clients.delete(ws);
      });
    });
  }
  
  // Broadcast customer updates (status changes, name updates, etc.)
  broadcastCustomerUpdate(customer, action = 'update') {
    const message = JSON.stringify({
      type: 'customer_update',
      data: customer,
      action,
      timestamp: new Date().toISOString()
    });
    
    this.clients.forEach((clientInfo, ws) => {
      if (ws.readyState === 1) { // 1 = OPEN state
        ws.send(message);
      }
    });
    
    console.log(`📡 Customer update broadcasted: ${customer._id || customer.id} (${action})`);
  }
  
  // Broadcast new message updates
  broadcastMessageUpdate(customerPhone, message, action = 'new') {
    const wsMessage = JSON.stringify({
      type: 'message_update',
      data: {
        customerId: customerPhone,
        message: message
      },
      action,
      timestamp: new Date().toISOString()
    });
    
    this.clients.forEach((clientInfo, ws) => {
      if (ws.readyState === 1) { // 1 = OPEN state
        ws.send(wsMessage);
      }
    });
    
    console.log(`📡 Message update broadcasted: ${customerPhone} (${action})`);
  }
  
  // Broadcast department count updates
  broadcastDepartmentCounts(counts) {
    const message = JSON.stringify({
      type: 'department_counts',
      data: counts,
      timestamp: new Date().toISOString()
    });
    
    this.clients.forEach((clientInfo, ws) => {
      if (ws.readyState === 1) { // 1 = OPEN state
        ws.send(message);
      }
    });
    
    console.log(`📡 Department counts broadcasted:`, counts);
  }
}

let wsManager = null;

export function initializeWebSocket(server) {
  if (!wsManager) {
    wsManager = new WebSocketManager(server);
    console.log('🔌 WebSocket server initialized');
  }
  return wsManager;
}

export function getWebSocketManager() {
  if (!wsManager) {
    throw new Error('WebSocket manager not initialized. Call initializeWebSocket first.');
  }
  return wsManager;
}
