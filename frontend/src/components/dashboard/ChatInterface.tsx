import { useState, useRef, useEffect, useLayoutEffect } from "react";
import { sendMessage as sendMessageApi, sendMediaMessage, baseURL } from "@/lib/api";
import { toast } from "@/hooks/use-toast";
import { fetchMessages } from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { 
  Send, 
  MessageCircle, 
  UserCheck,
  Clock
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
  // Centralized message fields for media support
  type?: string;
  media_url?: string;
  file_data?: string;
  file_type?: string;
  fileName?: string;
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
  setMessages?: (msgs: Message[]) => void;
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
}: ChatInterfaceProps) {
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
        await sendMediaMessage(
          customer.id,
          currentUser,
          currentUser,
          newMessage,
          type,
          base64,
          file.type,
          file.name
        );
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

  const handleKeyPress = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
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
                  {/* Render message content/media like WhatsApp */}
                  {message.type === 'image' && message.media_url && (
                    <img src={`${baseURL}${message.media_url}`} alt="Image" className="rounded-lg max-w-full max-h-60 mb-2" />
                  )}
                  {message.type === 'image' && message.file_data && !message.media_url && (
                    <img
                      src={`data:${message.file_type};base64,${message.file_data}`}
                      alt="Image"
                      className="rounded-lg max-w-full max-h-60 mb-2"
                    />
                  )}
                  {message.type === 'document' && message.media_url && (
                    <a href={`${baseURL}${message.media_url}`} target="_blank" rel="noopener noreferrer" className="text-blue-600 underline block mb-2">
                      📄 Download Document
                    </a>
                  )}
                  {message.type === 'document' && message.file_data && !message.media_url && (
                    <a
                      href={`data:${message.file_type};base64,${message.file_data}`}
                      download={message.fileName || 'document'}
                      className="text-blue-600 underline block mb-2"
                    >
                      📄 Download Document
                    </a>
                  )}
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
              onKeyPress={handleKeyPress}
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