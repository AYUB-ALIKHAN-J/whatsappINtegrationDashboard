import { useState, useEffect } from "react";
import { fetchDepartments } from "@/lib/api";
import { SidebarProvider, SidebarTrigger } from "@/components/ui/sidebar";
import { AppSidebar } from "@/components/layout/AppSidebar";
import { CustomerTable } from "./CustomerTable";
import { ChatInterface } from "./ChatInterface";
import { Button } from "@/components/ui/button";
import { RefreshCw } from "lucide-react";
import { toast } from "@/hooks/use-toast";
import { authAPI } from "@/lib/auth-api";


interface Customer {
  id: string;
  name: string;
  phone: string;
  status: "Welcome" | "Process" | "Approval";
  assignedDepartment: "Welcome" | "Process" | "Approval";
  lastMessage?: string;
  lastMessageTime?: string;
  unreadCount?: number;
}


interface Message {
  id: string;
  content: string;
  sender: "customer" | "staff";
  senderName: string;
  senderDepartment?: string;
  timestamp: string;
  isRead: boolean;
}

interface DashboardProps {
  user: {
    _id: string;
    name: string;
    username: string;
    department: string;
    role: string;
  };
  currentDepartment: string;
  onLogout: () => void;
}

export function Dashboard({ user, currentDepartment, onLogout }: DashboardProps) {

  const [customers, setCustomers] = useState<Customer[]>([]);
  const [selectedCustomer, setSelectedCustomer] = useState<Customer | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [loadingCustomers, setLoadingCustomers] = useState(false);
  const [loadingMessages, setLoadingMessages] = useState(false);

  // Function to load customers
  const loadCustomers = async (showToast = false) => {
    setLoadingCustomers(true);
    try {
      const response = await authAPI.customers.getByDepartment(currentDepartment);
      const data = await response.json();
      setCustomers(data);
      if (showToast) {
        toast({ title: "Refreshed", description: `Loaded ${data.length} customers` });
      }
    } catch (error) {
      toast({ title: "Error", description: "Failed to load customers" });
    } finally {
      setLoadingCustomers(false);
    }
  };

  // Fetch customers for the current department
  useEffect(() => {
    loadCustomers();
  }, [currentDepartment]);

  // Auto-refresh customers every 10 seconds
  useEffect(() => {
    const interval = setInterval(() => {
      loadCustomers();
    }, 10000); // Refresh every 10 seconds

    return () => clearInterval(interval);
  }, [currentDepartment]);


  const customerCounts = {
    welcome: customers.filter(c => c.status === "Welcome").length,
    process: customers.filter(c => c.status === "Process").length,
    approval: customers.filter(c => c.status === "Approval").length,
  };


  const handleSelectCustomer = (customer: Customer) => {
    setSelectedCustomer(customer);
    loadMessages(customer.id);
  };

  const loadMessages = async (customerId: string) => {
    setLoadingMessages(true);
    try {
      const response = await authAPI.chat.getMessages(customerId, currentDepartment);
      const data = await response.json();
      setMessages(data);
    } catch (error) {
      toast({ title: "Error", description: "Failed to load messages" });
    } finally {
      setLoadingMessages(false);
    }
  };

  // Auto-refresh messages every 5 seconds if a customer is selected
  useEffect(() => {
    if (!selectedCustomer) return;

    const interval = setInterval(() => {
      loadMessages(selectedCustomer.id);
    }, 5000); // Refresh messages every 5 seconds

    return () => clearInterval(interval);
  }, [selectedCustomer, currentDepartment]);


  const handleSendMessage = async (content: string) => {
    if (!selectedCustomer) return;
    try {
      const staffId = user._id;
      const staffName = user.name;
      const response = await authAPI.chat.sendMessage(selectedCustomer.id, staffId, staffName, content);
      const msg = await response.json();
      setMessages(prev => [...prev, msg]);
      toast({
        title: "Message sent",
        description: `Message sent to ${selectedCustomer.name}`,
      });
    } catch (error) {
      toast({ title: "Error", description: "Failed to send message" });
    }
  };
  // Dynamic workflow: get departments and move customer to next
  const [departments, setDepartments] = useState<any[]>([]);
  useEffect(() => {
    fetchDepartments().then(setDepartments);
  }, []);

  // Accepts both customerId and nextDepartmentName from CustomerTable
  const handleMoveToNext = async (customerId: string, nextDepartmentName: string) => {
    const customer = customers.find(c => c.id === customerId);
    if (!customer) return;
    try {
      await authAPI.customers.updateStatus(customerId, nextDepartmentName);
      await loadCustomers(); // Refresh the customer list after move
      toast({
        title: "Customer moved",
        description: `${customer.name} has been moved to ${nextDepartmentName}`,
      });
    } catch (error) {
      toast({ title: "Error", description: "Failed to update customer status" });
    }
  };

  return (
    <SidebarProvider>
      <div className="flex min-h-screen w-full bg-background">
        <AppSidebar
          currentDepartment={currentDepartment}
          userEmail={user.username}
          onLogout={onLogout}
          customerCounts={customerCounts}
        />
        
        <div className="flex-1 flex flex-col">
          <header className="h-16 border-b bg-card/50 flex items-center px-6 justify-between">
            <div className="flex items-center">
              <SidebarTrigger />
              <div className="ml-4">
                <h1 className="text-xl font-semibold">
                  {currentDepartment.charAt(0).toUpperCase() + currentDepartment.slice(1)} Team Dashboard
                </h1>
                <p className="text-sm text-muted-foreground">
                  Manage customer conversations and workflow
                </p>
              </div>
            </div>
            <Button 
              variant="outline" 
              size="sm" 
              onClick={() => loadCustomers(true)}
              disabled={loadingCustomers}
              className="flex items-center gap-2"
            >
              <RefreshCw className={`h-4 w-4 ${loadingCustomers ? 'animate-spin' : ''}`} />
              Refresh
            </Button>
          </header>

          <main className="flex-1 p-6">
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 h-full">
              <CustomerTable
                customers={customers}
                currentDepartment={currentDepartment}
                onSelectCustomer={handleSelectCustomer}
                onMoveToNext={handleMoveToNext}
                selectedCustomerId={selectedCustomer?.id}
              />
              
              <ChatInterface
                customer={selectedCustomer}
                messages={messages}
                setMessages={setMessages}
                currentUser={user.name}
                currentDepartment={currentDepartment}
                onSendMessage={handleSendMessage}
              />
            </div>
          </main>
        </div>
      </div>
    </SidebarProvider>
  );
}