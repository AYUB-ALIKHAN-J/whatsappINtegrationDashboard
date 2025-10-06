import { createContext, useContext, useEffect, useState, ReactNode } from 'react';

interface WebSocketMessage {
  type: 'customer_update' | 'message_update' | 'department_counts';
  data: any;
}

interface WebSocketContextType {
  isConnected: boolean;
  sendMessage: (message: any) => void;
  subscribe: (type: string, callback: (data: any) => void) => () => void;
}

const WebSocketContext = createContext<WebSocketContextType | null>(null);

interface WebSocketProviderProps {
  children: ReactNode;
}

export function WebSocketProvider({ children }: WebSocketProviderProps) {
  const [ws, setWs] = useState<WebSocket | null>(null);
  const [isConnected, setIsConnected] = useState(false);
  const [subscribers, setSubscribers] = useState<Map<string, Set<(data: any) => void>>>(new Map());

  useEffect(() => {
    const connectWebSocket = () => {
      try {
        // Use the same port as the backend server with WebSocket path
        const wsUrl = `ws://localhost:${import.meta.env.PORT || 3000}/ws`;
        console.log('🔄 Connecting to WebSocket:', wsUrl);
        
        const websocket = new WebSocket(wsUrl);
        
        websocket.onopen = () => {
          console.log('✅ WebSocket connected');
          setIsConnected(true);
          setWs(websocket);
        };
        
        websocket.onmessage = (event) => {
          try {
            const message: WebSocketMessage = JSON.parse(event.data);
            console.log('📨 WebSocket message received:', message);
            
            // Notify subscribers for this message type
            const typeSubscribers = subscribers.get(message.type);
            if (typeSubscribers) {
              typeSubscribers.forEach(callback => callback(message.data));
            }
          } catch (error) {
            console.error('❌ Error parsing WebSocket message:', error);
          }
        };
        
        websocket.onclose = () => {
          console.log('🔌 WebSocket disconnected, attempting reconnection...');
          setIsConnected(false);
          setWs(null);
          // Reconnect after 3 seconds
          setTimeout(connectWebSocket, 3000);
        };
        
        websocket.onerror = (error) => {
          console.error('❌ WebSocket error:', error);
          setIsConnected(false);
        };
        
      } catch (error) {
        console.error('❌ WebSocket connection error:', error);
        // Retry after 3 seconds
        setTimeout(connectWebSocket, 3000);
      }
    };
    
    connectWebSocket();
    
    // Cleanup on unmount
    return () => {
      if (ws) {
        ws.close();
      }
    };
  }, []);

  const sendMessage = (message: any) => {
    if (ws && ws.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify(message));
    } else {
      console.warn('⚠️ WebSocket not connected, cannot send message');
    }
  };

  const subscribe = (type: string, callback: (data: any) => void) => {
    setSubscribers(prev => {
      const newSubscribers = new Map(prev);
      if (!newSubscribers.has(type)) {
        newSubscribers.set(type, new Set());
      }
      newSubscribers.get(type)!.add(callback);
      return newSubscribers;
    });

    // Return unsubscribe function
    return () => {
      setSubscribers(prev => {
        const newSubscribers = new Map(prev);
        const typeSubscribers = newSubscribers.get(type);
        if (typeSubscribers) {
          typeSubscribers.delete(callback);
          if (typeSubscribers.size === 0) {
            newSubscribers.delete(type);
          }
        }
        return newSubscribers;
      });
    };
  };

  return (
    <WebSocketContext.Provider value={{ isConnected, sendMessage, subscribe }}>
      {children}
    </WebSocketContext.Provider>
  );
}

export function useWebSocket() {
  const context = useContext(WebSocketContext);
  if (!context) {
    throw new Error('useWebSocket must be used within a WebSocketProvider');
  }
  return context;
}

// Convenience hooks for specific message types
export function useCustomerUpdates(callback: (customer: any) => void) {
  const { subscribe } = useWebSocket();
  
  useEffect(() => {
    return subscribe('customer_update', callback);
  }, [callback, subscribe]);
}

export function useMessageUpdates(callback: (data: { customerId: string; message: any }) => void) {
  const { subscribe } = useWebSocket();
  
  useEffect(() => {
    return subscribe('message_update', callback);
  }, [callback, subscribe]);
}

export function useDepartmentCountUpdates(callback: (counts: any) => void) {
  const { subscribe } = useWebSocket();
  
  useEffect(() => {
    return subscribe('department_counts', callback);
  }, [callback, subscribe]);
}
