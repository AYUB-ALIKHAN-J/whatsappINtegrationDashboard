import { useState, useRef, useEffect, useLayoutEffect } from "react";
import { sendMediaMessage, baseURL, fetchMessages } from "@/lib/api";
import { toast } from "@/hooks/use-toast";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { useMessageUpdates } from "@/hooks/use-websocket";
import { 
  Send, 
  MessageCircle, 
  UserCheck,
  Clock,
  FileText,
  Download
} from "lucide-react";

// --- INTERFACES ---
interface Message {
  id: string;
  content: string;
  sender: "customer" | "staff";
  senderName: string;
  senderDepartment?: string;
  timestamp: string;
  isRead: boolean;
  // S3 integration fields for media support
  type?: string;
  s3Url?: string;
  s3Key?: string;
  fileSize?: number;
  hasMedia?: boolean;
  mediaEndpoint?: string;
  fileName?: string;
  mimeType?: string;
  // Legacy fields (for backward compatibility)
  media_url?: string;
  file_data?: string;
  file_type?: string;
}

interface Customer {
  id: string;
  name: string;
  phone: string;
  status: "Welcome" | "Process" | "Approval";
}

type ChatInterfaceProps = {
  customer: Customer | null;
  messages: Message[];
  setMessages?: React.Dispatch<React.SetStateAction<Message[]>>;
  currentUser: string;
  currentDepartment: string;
  onSendMessage: (content: string) => void;
};

// --- COMPONENT ---
export function ChatInterface({ 
  customer, 
  messages, 
  setMessages,
  currentUser, 
  currentDepartment,
  onSendMessage 
}: Readonly<ChatInterfaceProps>) {
  
  // State for S3 media URLs
  const [mediaUrls, setMediaUrls] = useState<Record<string, string>>({});
  
  // Function to fetch S3 signed URL for media
  const fetchMediaUrl = async (phone: string, messageId: string) => {
    try {
      const response = await fetch(`${baseURL}/api/media/${phone}/${messageId}`);
      if (response.ok) {
        const data = await response.json();
        return data.signedUrl;
      }
    } catch (error) {
      console.error('Failed to fetch media URL:', error);
    }
    return null;
  };
  
  // Load media URLs for messages with S3 media
  useEffect(() => {
    if (!customer) return;
    
    const loadMediaUrls = async () => {
      const urlPromises = messages
        .filter(msg => msg.type !== 'text' && (msg.hasMedia || msg.s3Url))
        .map(async (msg) => {
          if (!mediaUrls[msg.id]) {
            const url = await fetchMediaUrl(customer.phone, msg.id);
            return { messageId: msg.id, url };
          }
          return null;
        });
      
      const results = await Promise.all(urlPromises);
      const newUrls = results.reduce((acc, result) => {
        if (result?.url) {
          acc[result.messageId] = result.url;
        }
        return acc;
      }, {} as Record<string, string>);
      
      if (Object.keys(newUrls).length > 0) {
        setMediaUrls(prev => ({ ...prev, ...newUrls }));
      }
    };
    
    loadMediaUrls();
  }, [messages, customer, mediaUrls]);

  // Poll for new messages every 3 seconds when a customer is selected
  useEffect(() => {
    if (!customer || !setMessages) return;
    const interval = setInterval(() => {
      fetchMessages(customer.id).then(msgs => {
        console.log('Fetched messages:', msgs);
        setMessages(msgs);
      }).catch(() => {});
    }, 3000);
    return () => clearInterval(interval);
  }, [customer, setMessages]);

  // WebSocket real-time message updates
  useMessageUpdates(({ customerId, message }) => {
    console.log('📨 Message update received:', { customerId, message });
    
    // Only update if this message is for the currently selected customer
    if (customer && customerId === customer.id && setMessages) {
      setMessages((prev: Message[]) => {
        // Check if message already exists (prevent duplicates)
        const existingIndex = prev.findIndex(m => m.id === message._id);
        if (existingIndex !== -1) {
          // Update existing message
          const updated = [...prev];
          updated[existingIndex] = {
            ...updated[existingIndex],
            id: message._id,
            content: message.text || message.caption || `${message.type} file`,
            sender: message.senderType,
            senderName: message.senderName,
            senderDepartment: message.department,
            timestamp: message.timestamp,
            isRead: message.isRead || false,
            type: message.type,
            s3Url: message.s3Url,
            s3Key: message.s3Key,
            fileSize: message.fileSize,
            hasMedia: !!(message.s3Url || message.file_data),
            mediaEndpoint: message.s3Url ? `/api/media/${customer.phone}/${message.messageId || message._id}` : null,
            fileName: message.fileName,
            mimeType: message.mimeType || message.file_type
          };
          return updated;
        } else {
          // Add new message
          const newMsg: Message = {
            id: message._id,
            content: message.text || message.caption || `${message.type} file`,
            sender: message.senderType,
            senderName: message.senderName,
            senderDepartment: message.department,
            timestamp: message.timestamp,
            isRead: message.isRead || false,
            type: message.type,
            s3Url: message.s3Url,
            s3Key: message.s3Key,
            fileSize: message.fileSize,
            hasMedia: !!(message.s3Url || message.file_data),
            mediaEndpoint: message.s3Url ? `/api/media/${customer.phone}/${message.messageId || message._id}` : null,
            fileName: message.fileName,
            mimeType: message.mimeType || message.file_type
          };
          return [...prev, newMsg].sort((a, b) => new Date(a.timestamp).getTime() - new Date(b.timestamp).getTime());
        }
      });
    }
  });

  const [newMessage, setNewMessage] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [filePreview, setFilePreview] = useState<string | null>(null);
  const [fileType, setFileType] = useState<string | null>(null);
  // Handle file input change
  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const selected = e.target.files?.[0] || null;
    setFile(selected);
    if (selected) {
      setFileType(selected.type);
      const reader = new FileReader();
      reader.onload = (ev) => {
        setFilePreview(ev.target?.result as string);
      };
      reader.readAsDataURL(selected);
    } else {
      setFilePreview(null);
      setFileType(null);
    }
  };
  
  // --- IMPROVED SCROLL LOGIC & NOTIFICATION ---
  const scrollContainerRef = useRef<HTMLDivElement>(null);
  const prevCount = useRef(0);
  const seenMessageIds = useRef<Set<string>>(new Set());

  // Scroll to bottom on new message (if sent by staff or user is near bottom)
  useLayoutEffect(() => {
    const container = scrollContainerRef.current;
    if (!container || !customer) return;

    if (messages.length > prevCount.current) {
      const lastMessage = messages[messages.length - 1];
      const sentByCurrentUser = lastMessage?.sender === "staff";
      const nearBottom =
        Math.abs(container.scrollHeight - container.scrollTop - container.clientHeight) < 50;
      if (sentByCurrentUser || nearBottom) {
        container.scrollTo({
          top: container.scrollHeight,
          behavior: "smooth",
        });
      }
    }
    prevCount.current = messages.length;
  }, [messages, customer]);

  // Notify when scrolling up and a new unseen message appears
  const handleScroll = () => {
    const container = scrollContainerRef.current;
    if (!container) return;
    // Find the first message in view
    const messageDivs = Array.from(container.querySelectorAll('[data-message-id]'));
    for (const div of messageDivs) {
      const rect = div.getBoundingClientRect();
      const containerRect = container.getBoundingClientRect();
      // If top of message is visible in container
      if (rect.top >= containerRect.top && rect.top < containerRect.bottom) {
        const id = div.getAttribute('data-message-id');
        if (id && !seenMessageIds.current.has(id)) {
          seenMessageIds.current.add(id);
          toast({
            title: "New message",
            description: "A new message appeared as you scrolled up.",
            duration: 3000
          });
        }
        break;
      }
    }
  };

  const handleSend = async () => {
    if (!customer) return;
    // If file is attached, send as image or document
    if (file) {
      const reader = new FileReader();
      reader.onload = async (ev) => {
        const base64 = (ev.target?.result as string)?.split(",")[1];
        const type = file.type.startsWith("image/") ? "image" : "document";
        await sendMediaMessage({
          customerPhone: customer.phone,
          staffId: currentUser,
          staffName: currentUser,
          content: newMessage,
          type,
          file_data: base64,
          file_type: file.type,
          fileName: file.name,
          department: currentDepartment
        });
        setFile(null);
        setFilePreview(null);
        setFileType(null);
        setNewMessage("");
        if (setMessages) fetchMessages(customer.id).then(setMessages);
      };
      reader.readAsDataURL(file);
      return;
    }
    // Otherwise, send as text
    if (newMessage.trim()) {
      onSendMessage(newMessage.trim());
      setNewMessage("");
    }
  };
  // Remove attached file
  const handleRemoveFile = () => {
    setFile(null);
    setFilePreview(null);
    setFileType(null);
  };

  // --- HELPER FUNCTIONS ---
  const getDepartmentColor = (department?: string) => {
    switch (department) {
      case "Welcome":
        return "bg-status-welcome text-white";
      case "Process":
        return "bg-status-process text-white";
      case "Approval":
        return "bg-status-approval text-white";
      default:
        return "bg-muted text-muted-foreground";
    }
  };

  const getDepartmentName = (department?: string) => {
    switch (department) {
      case "Welcome":
        return "Welcome Team";
      case "Process":
        return "Process Team";
      case "Approval":
        return "Approval Team";
      default:
        return "Unknown";
    }
  };

  // --- RENDER LOGIC ---
  if (!customer) {
    return (
      <Card className="h-full">
        <CardContent className="h-full flex items-center justify-center">
          <div className="text-center">
            <MessageCircle className="w-16 h-16 text-muted-foreground mx-auto mb-4" />
            <h3 className="text-lg font-semibold mb-2">Select a Customer</h3>
            <p className="text-muted-foreground">
              Choose a customer from the table to start chatting
            </p>
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className="h-full flex flex-col">
      <CardHeader className="pb-4 border-b">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <Avatar className="w-10 h-10">
              <AvatarFallback className="bg-whatsapp text-white">
                {customer.name.charAt(0).toUpperCase()}
              </AvatarFallback>
            </Avatar>
            <div>
              <CardTitle className="text-lg">{customer.name}</CardTitle>
              <div className="flex items-center gap-2 text-sm text-muted-foreground">
                <span>{customer.phone}</span>
                <Badge className={getDepartmentColor(customer.status)}>
                  {getDepartmentName(customer.status)}
                </Badge>
              </div>
            </div>
          </div>
          <div className="flex items-center gap-2 text-sm text-muted-foreground">
            <MessageCircle className="w-4 h-4" />
            {messages.length} messages
          </div>
        </div>
      </CardHeader>

      <CardContent className="flex-1 flex flex-col p-0">
        <div
          ref={scrollContainerRef}
          className="flex-1 overflow-y-auto p-4 space-y-4 max-h-96"
          onScroll={handleScroll}
        >
          {messages.length === 0 ? (
            <div className="text-center py-8">
              <p className="text-muted-foreground">No messages yet. Start the conversation!</p>
            </div>
          ) : (
            messages.map((message) => (
              <div
                key={message.id}
                data-message-id={message.id}
                className={`flex ${message.sender === "customer" ? "justify-start" : "justify-end"}`}
              >
                <div className={`max-w-[70%] ${
                  message.sender === "customer"
                    ? "bg-whatsapp-light border border-whatsapp/20"
                    : "bg-primary text-primary-foreground"
                } rounded-lg p-3`}>
                  {message.sender === "staff" && (
                    <div className="flex items-center gap-2 mb-2 text-xs opacity-80">
                      <UserCheck className="w-3 h-3" />
                      <span>{message.senderName} ({getDepartmentName(message.senderDepartment)})</span>
                    </div>
                  )}
                  {/* Render message content/media like WhatsApp - S3 integrated */}
                  {message.type === 'image' && (() => {
                    let imageContent = null;
                    if (mediaUrls[message.id]) {
                      imageContent = (
                        <img 
                          src={mediaUrls[message.id]} 
                          alt="Shared media" 
                          className="rounded-lg max-w-full max-h-60" 
                        />
                      );
                    } else if (message.s3Url || message.hasMedia) {
                      imageContent = (
                        <div className="bg-gray-100 rounded-lg p-4 max-w-60">
                          <p className="text-sm text-gray-600">Loading image...</p>
                        </div>
                      );
                    }
                    return <div className="mb-2">{imageContent}</div>;
                  })()}
                  
                  {message.type === 'document' && (() => {
                    let documentContent = null;
                    if (mediaUrls[message.id]) {
                      documentContent = (
                        <a 
                          href={mediaUrls[message.id]} 
                          download={message.fileName || 'document'}
                          className="flex items-center gap-2 bg-gray-100 rounded-lg p-3 hover:bg-gray-200 transition-colors text-blue-600"
                        >
                          <FileText className="h-4 w-4" />
                          <span className="text-sm">📄 {message.fileName || 'Document'}</span>
                          <Download className="h-4 w-4" />
                        </a>
                      );
                    } else if (message.s3Url || message.hasMedia) {
                      documentContent = (
                        <div className="bg-gray-100 rounded-lg p-4">
                          <p className="text-sm text-gray-600">Loading document...</p>
                        </div>
                      );
                    }
                    return <div className="mb-2">{documentContent}</div>;
                  })()}

                  {message.type === 'audio' && (() => {
                    let audioContent = null;
                    if (mediaUrls[message.id]) {
                      audioContent = (
                        <audio controls className="max-w-full">
                          <source src={mediaUrls[message.id]} type="audio/mpeg" />
                          <track kind="captions" />
                          Your browser does not support the audio element.
                        </audio>
                      );
                    } else if (message.s3Url || message.hasMedia) {
                      audioContent = (
                        <div className="bg-gray-100 rounded-lg p-4">
                          <p className="text-sm text-gray-600">Loading audio...</p>
                        </div>
                      );
                    }
                    return <div className="mb-2">{audioContent}</div>;
                  })()}

                  {message.type === 'video' && (() => {
                    if (mediaUrls[message.id]) {
                      return (
                        <div className="mb-2">
                          <video controls className="rounded-lg max-w-full max-h-60">
                            <source src={mediaUrls[message.id]} type="video/mp4" />
                            <track kind="captions" />
                            Your browser does not support the video element.
                          </video>
                        </div>
                      );
                    } else if (message.s3Url || message.hasMedia) {
                      return (
                        <div className="mb-2">
                          <div className="bg-gray-100 rounded-lg p-4">
                            <p className="text-sm text-gray-600">Loading video...</p>
                          </div>
                        </div>
                      );
                    }
                    return null;
                  })()}
                  {/* Fallback for text and other types */}
                  {(!message.type || message.type === 'text' || message.type === 'system') && (
                    <p className="text-sm">{message.content}</p>
                  )}
                  <div className="flex items-center gap-1 mt-2 text-xs opacity-70">
                    <Clock className="w-3 h-3" />
                    {new Date(message.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                    {message.sender === "staff" && message.isRead && (
                      <span title="Read by customer" className="ml-1 text-blue-500">
                        {/* Blue tick icon (double checkmark) */}
                        <svg width="16" height="16" viewBox="0 0 20 20" fill="none" xmlns="http://www.w3.org/2000/svg" className="inline-block align-middle">
                          <path d="M7 10.5L10 13.5L17 6.5" stroke="#3b82f6" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
                          <path d="M3 10.5L7 14.5L9 12.5" stroke="#3b82f6" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
                        </svg>
                      </span>
                    )}
                  </div>
                </div>
              </div>
            ))
          )}
        </div>

        <div className="border-t p-4">
          <div className="flex gap-2 items-center">
            <Input
              placeholder="Type your message..."
              value={newMessage}
              onChange={(e) => setNewMessage(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.shiftKey) {
                  e.preventDefault();
                  handleSend();
                }
              }}
              className="flex-1"
              disabled={!!file}
            />
            <label className="cursor-pointer">
              <input
                type="file"
                accept="image/*,application/pdf,application/msword,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
                style={{ display: 'none' }}
                onChange={handleFileChange}
              />
              <span className="inline-block px-2 py-1 bg-muted rounded hover:bg-muted-foreground/10">📎</span>
            </label>
            <Button 
              onClick={handleSend}
              disabled={!(newMessage.trim() || file)}
              className="gap-2"
            >
              <Send className="w-4 h-4" />
              Send
            </Button>
          </div>
          {/* File preview */}
          {file && (
            <div className="mt-2 flex items-center gap-2">
              {fileType?.startsWith('image/') && filePreview && (
                <img src={filePreview} alt="preview" className="w-16 h-16 object-cover rounded" />
              )}
              {fileType && !fileType.startsWith('image/') && (
                <span className="text-sm">{file.name}</span>
              )}
              <Button size="sm" variant="outline" onClick={handleRemoveFile}>Remove</Button>
            </div>
          )}
          <p className="text-xs text-muted-foreground mt-2">
            Messages will show as "{currentUser} ({getDepartmentName(currentDepartment)})" to the customer
          </p>
        </div>
      </CardContent>
    </Card>
  );
}