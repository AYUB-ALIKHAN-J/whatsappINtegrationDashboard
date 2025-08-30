import { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Input } from "@/components/ui/input";
import { LogOut, Send, ArrowRightCircle } from "lucide-react";

interface StaffDashboardProps {
  onLogout: () => void;
  staff: {
    _id: string;
    name: string;
    department: string;
  };
}

interface Customer {
  _id: string;
  name: string;
  phone: string;
  current_department_id: string;
  status: string;
}

interface Message {
  _id: string;
  customer_id: string;
  staff_id: string | null;
  message_text: string;
  sender_type: "customer" | "staff";
  timestamp: string;
}

export function StaffDashboard({ onLogout, staff }: StaffDashboardProps) {
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [selectedCustomer, setSelectedCustomer] = useState<Customer | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [newMessage, setNewMessage] = useState("");
  const [isLoading, setIsLoading] = useState(false);

  useEffect(() => {
    if (staff.department) {
      fetchCustomersByDepartment(staff.department);
    }
  }, [staff.department]);

  const fetchCustomersByDepartment = async (departmentId: string) => {
    try {
      const response = await fetch(`http://localhost:3000/customers?departmentId=${departmentId}`);
      const data = await response.json();
      if (data.success) {
        setCustomers(data.customers);
      }
    } catch (error) {
      console.error("Failed to fetch customers:", error);
    }
  };

  const fetchMessages = async (customerId: string) => {
    try {
      const response = await fetch(`http://localhost:3000/messages/${customerId}`);
      const data = await response.json();
      if (data.success) {
        setMessages(data.messages);
      }
    } catch (error) {
      console.error("Failed to fetch messages:", error);
    }
  };

  const handleSelectCustomer = (customer: Customer) => {
    setSelectedCustomer(customer);
    fetchMessages(customer._id);
  };

  const handleSendMessage = async () => {
    if (!newMessage.trim() || !selectedCustomer) return;

    setIsLoading(true);
    try {
      const response = await fetch("http://localhost:3000/send-message", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          customerId: selectedCustomer._id,
          staffId: staff._id,
          messageText: newMessage
        })
      });
      const data = await response.json();
      if (data.success) {
        setMessages([...messages, data.message]);
        setNewMessage("");
      }
    } catch (error) {
      console.error("Failed to send message:", error);
    }
    setIsLoading(false);
  };

  const handleNextDepartment = async () => {
    if (!selectedCustomer) return;

    try {
      const response = await fetch(`http://localhost:3000/customers/${selectedCustomer.phone}/next`, {
        method: "POST"
      });
      const data = await response.json();
      if (data.success) {
        // Refresh customer list
        fetchCustomersByDepartment(staff.department);
        setSelectedCustomer(null);
        setMessages([]);
      } else {
        console.error("Failed to move customer to next department:", data.message);
      }
    } catch (error) {
      console.error("Failed to move customer to next department:", error);
    }
  };

  return (
    <div className="h-screen w-full flex">
      <aside className="w-1/4 border-r flex flex-col">
        <div className="p-4 border-b flex justify-between items-center">
          <h2 className="text-xl font-bold">Customers</h2>
          <Button onClick={onLogout} variant="outline" size="icon">
            <LogOut className="h-4 w-4" />
          </Button>
        </div>
        <div className="flex-1 overflow-y-auto">
          {customers.map((customer) => (
            <div
              key={customer._id}
              className={`p-4 cursor-pointer hover:bg-gray-100 ${
                selectedCustomer?._id === customer._id ? "bg-gray-200" : ""
              }`}
              onClick={() => handleSelectCustomer(customer)}
            >
              <p className="font-semibold">{customer.name}</p>
              <p className="text-sm text-gray-500">{customer.phone}</p>
            </div>
          ))}
        </div>
      </aside>
      <main className="w-3/4 flex flex-col">
        {selectedCustomer ? (
          <>
            <div className="p-4 border-b flex justify-between items-center">
              <div className="flex items-center gap-4">
                <Avatar>
                  <AvatarImage src={`https://ui-avatars.com/api/?name=${selectedCustomer.name}`} />
                  <AvatarFallback>{selectedCustomer.name.charAt(0)}</AvatarFallback>
                </Avatar>
                <div>
                  <h3 className="text-lg font-bold">{selectedCustomer.name}</h3>
                  <p className="text-sm text-gray-500">{selectedCustomer.status}</p>
                </div>
              </div>
              <Button onClick={handleNextDepartment} variant="outline">
                Next Department <ArrowRightCircle className="ml-2 h-4 w-4" />
              </Button>
            </div>
            <div className="flex-1 p-4 overflow-y-auto bg-gray-50">
              {messages.map((msg) => (
                <div
                  key={msg._id}
                  className={`flex mb-4 ${msg.sender_type === "staff" ? "justify-end" : "justify-start"}`}
                >
                  <div
                    className={`p-3 rounded-lg max-w-md ${
                      msg.sender_type === "staff" ? "bg-blue-500 text-white" : "bg-gray-200"
                    }`}
                  >
                    <p>{msg.message_text}</p>
                    <p className="text-xs mt-1 opacity-75">
                      {new Date(msg.timestamp).toLocaleTimeString()}
                    </p>
                  </div>
                </div>
              ))}
            </div>
            <div className="p-4 border-t flex items-center gap-4">
              <Input
                placeholder="Type a message..."
                value={newMessage}
                onChange={(e) => setNewMessage(e.target.value)}
                onKeyPress={(e) => e.key === "Enter" && handleSendMessage()}
              />
              <Button onClick={handleSendMessage} disabled={isLoading}>
                <Send className="h-4 w-4" />
              </Button>
            </div>
          </>
        ) : (
          <div className="flex-1 flex items-center justify-center">
            <p className="text-gray-500">Select a customer to start a conversation</p>
          </div>
        )}
      </main>
    </div>
  );
}
