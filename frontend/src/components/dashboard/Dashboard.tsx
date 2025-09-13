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
  const [allCustomers, setAllCustomers] = useState<Customer[]>([]); // For sidebar counts
  const [departments, setDepartments] = useState<any[]>([]);
  const [selectedCustomer, setSelectedCustomer] = useState<Customer | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [loadingCustomers, setLoadingCustomers] = useState(false);
  const [loadingMessages, setLoadingMessages] = useState(false);

  // Function to load customers
  // src/components/dashboard/Dashboard.tsx

  // Function to load customers for current department
const loadCustomers = async (showToast = false) => {
  setLoadingCustomers(true);
  try {
    const response = await authAPI.customers.getByDepartment(currentDepartment);
    const data = await response.json();

    // ✅ ADD THIS VALIDATION BLOCK
    if (Array.isArray(data)) {
      setCustomers(data); // Only set state if data is an array
      if (showToast) {
        toast({ title: "Refreshed", description: `Loaded ${data.length} customers` });
      }
    } else {
      // Handle the error case where the API returned an object
      console.error("API did not return an array:", data);
      toast({ 
        title: "Error", 
        description: data.error || "Failed to load customers.", 
        variant: "destructive" 
      });
      setCustomers([]); // Reset to an empty array to prevent crashing
    }

  } catch (error) {
    toast({ title: "Error", description: "An unexpected error occurred." });
    setCustomers([]); // Also reset on network or parsing errors
  } finally {
    setLoadingCustomers(false);
  }
};

// Function to load all customers for sidebar counts
const loadAllCustomers = async () => {
  try {
    console.log('[DEBUG] Loading all customers for sidebar...');
    const response = await authAPI.admin.getCustomers();
    const data = await response.json();
    console.log('[DEBUG] All customers response:', data);
    
    // Handle both response formats: direct array or {success: true, customers: [...]}
    let customersArray;
    if (Array.isArray(data)) {
      customersArray = data;
    } else if (data.success && Array.isArray(data.customers)) {
      customersArray = data.customers;
    } else {
      console.error('[DEBUG] Unexpected response format:', data);
      return;
    }
    
    setAllCustomers(customersArray);
    console.log('[DEBUG] All customers state updated:', customersArray.length, 'customers');
  } catch (error) {
    console.error("Failed to load all customers for sidebar:", error);
  }
};

  // Fetch customers for the current department and all customers for sidebar
  useEffect(() => {
    loadCustomers();
    loadAllCustomers();
  }, [currentDepartment]);

  // Auto-refresh customers every 10 seconds
  useEffect(() => {
    const interval = setInterval(() => {
      loadCustomers();
      loadAllCustomers();
    }, 10000); // Refresh every 10 seconds

    return () => clearInterval(interval);
  }, [currentDepartment]);


  const customerCounts = departments.reduce((counts, dept) => {
    counts[dept.name.toLowerCase()] = allCustomers.filter(c => c.status === dept.name).length;
    return counts;
  }, {} as Record<string, number>);
  
  console.log('[DEBUG] Customer counts calculated:', customerCounts);
  console.log('[DEBUG] All customers:', allCustomers.length);
  console.log('[DEBUG] Departments:', departments.map(d => d.name));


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
    console.log('🔵 [FRONTEND] Sending message:', {
      phone: selectedCustomer.phone,
      staffId: user._id,
      staffName: user.name,
      department: user.department,
      content
    });
    
    try {
      const staffId = user._id;
      const staffName = user.name;
      const department = user.department;
      const response = await authAPI.chat.sendMessage(selectedCustomer.phone, staffId, staffName, content, department);
      
      console.log('📨 [FRONTEND] Response received:', response.status);
      
      const msg = await response.json();
      console.log('📋 [FRONTEND] Message data:', msg);
      
      setMessages(prev => [...prev, msg]);
      toast({
        title: "Message sent",
        description: `Message sent to ${selectedCustomer.name}`,
      });
    } catch (error) {
      console.error('❌ [FRONTEND] Error sending message:', error);
      toast({ title: "Error", description: "Failed to send message" });
    }
  };
  // Dynamic workflow: get departments and move customer to next
  useEffect(() => {
    fetchDepartments().then(setDepartments);
  }, []);

  // Accepts both customerId and nextDepartmentName from CustomerTable
 // src/components/dashboard/Dashboard.tsx

  const refreshSidebarAfterMove = async () => {
    await loadAllCustomers();
    // Force a re-render by toggling loading state briefly
    setLoadingCustomers(true);
    setTimeout(() => setLoadingCustomers(false), 100);
  };

  const handleMoveToNext = async (customerId: string, nextDepartmentName: string) => {
    const customer = customers.find(c => c.id === customerId);
    if (!customer) {
      console.error(`Customer with id ${customerId} not found`);
      return;
    }

    console.log(`[DEBUG] Moving customer ${customer.name} (${customer.phone}) to ${nextDepartmentName}`);

    try {
      // 1. Update the customer's department assignment
      const response = await authAPI.customers.updateCustomerDepartment(customerId, nextDepartmentName);
      
      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || 'Failed to move customer');
      }

      // 2. Show success toast
      toast(
        {
          title: "Customer moved",
          description: `${customer.name} moved to ${nextDepartmentName} department`,
        },
      );

      // 3. Wait a moment for backend to process, then refresh sidebar counts
      console.log('[DEBUG] Refreshing sidebar counts...');
      setTimeout(refreshSidebarAfterMove, 500);
      console.log('[DEBUG] Sidebar refresh scheduled');

      // 4. If the moved customer was selected, clear the chat interface
      if (selectedCustomer?.id === customerId) {
        setSelectedCustomer(null);
        setMessages([]);
      }

    } catch (error) {
      console.error('Error moving customer:', error);
      toast({
        title: "Error", 
        description: error instanceof Error ? error.message : "Failed to move customer"
      });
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