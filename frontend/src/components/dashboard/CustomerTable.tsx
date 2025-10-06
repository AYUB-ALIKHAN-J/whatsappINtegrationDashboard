import { useState, useEffect } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { fetchDepartments } from "@/lib/api";
import { updateCustomerName } from "@/lib/updateCustomerName";
import { 
  Table, 
  TableBody, 
  TableCell, 
  TableHead, 
  TableHeader, 
  TableRow 
} from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { 
  MessageCircle, 
  ArrowRight,   
  Clock, 
  Phone,
  Users
} from "lucide-react";

interface Customer {
  id: string;
  name: string;
  phone: string;
  status: string; // Now dynamic
  assignedDepartment: string; // Now dynamic
  lastMessage?: string;
  lastMessageTime?: string;
  unreadCount?: number;
}

interface CustomerTableProps {
  customers: Customer[];
  currentDepartment: string;
  onSelectCustomer: (customer: Customer) => void;
  onMoveToNext: (customerId: string, nextDepartmentName: string) => void;
  selectedCustomerId?: string;
}

export function CustomerTable({ 
  customers, 
  currentDepartment, 
  onSelectCustomer, 
  onMoveToNext,
  selectedCustomerId 
}: CustomerTableProps) {
  // Dynamically assign a color to each department for status badge
  const getStatusInfo = (status: string) => {
    if (!departments.length) return { label: status, color: "bg-gray-400 text-white" };
    const idx = departments.findIndex((d) => d.name === status);
    // Cycle through a palette for department colors
    const palette = [
      "bg-blue-500 text-white",
      "bg-yellow-500 text-white",
      "bg-green-500 text-white",
      "bg-purple-500 text-white",
      "bg-pink-500 text-white",
      "bg-indigo-500 text-white",
      "bg-red-500 text-white",
      "bg-teal-500 text-white",
      "bg-orange-500 text-white"
    ];
    const color = idx !== -1 ? palette[idx % palette.length] : "bg-gray-400 text-white";
    return { label: status, color };
  };

  const [departments, setDepartments] = useState<any[]>([]);
  const [editingCustomerId, setEditingCustomerId] = useState<string | null>(null);
  const [editingName, setEditingName] = useState<string>("");
  useEffect(() => {
    fetchDepartments().then((fetchedDepts) => {
      // Sort departments by order field to ensure correct sequence
      const sortedDepts = fetchedDepts.sort((a, b) => (a.order || 0) - (b.order || 0));
      setDepartments(sortedDepts);
      console.log('📋 Departments loaded in order:', sortedDepts);
    });
  }, []);

  // --- REFINED HELPER LOGIC ---

  // Gets the name of the next department, or null if it's the last one.
  const getNextDepartment = (currentDept: string) => {
    console.log('🔍 getNextDepartment called with:', currentDept);
    console.log('🔍 Available departments:', departments);
    
    if (!departments.length) {
      console.log('❌ No departments loaded');
      return null;
    }
    
    // Try exact match first, then case-insensitive match
    let currentIndex = departments.findIndex((d) => d.name === currentDept);
    if (currentIndex === -1) {
      currentIndex = departments.findIndex((d) => d.name.toLowerCase() === currentDept.toLowerCase());
    }
    
    console.log('🔍 Current department index:', currentIndex);
    
    if (currentIndex === -1) {
      console.log('❌ Current department not found in list');
      return null;
    }
    
    if (currentIndex >= departments.length - 1) {
      console.log('✅ This is the last department, no next department');
      return null;
    }
    
    const nextDept = departments[currentIndex + 1].name;
    console.log('✅ Next department found:', nextDept);
    return nextDept;
  };

  // Determines if the "Move" button should be visible.
  const canMoveToNext = (customerStatus: string) => {
    // The button should only show if the customer is in the current department
    // AND there is a next department to move to.
    const result = customerStatus === currentDepartment && getNextDepartment(currentDepartment) !== null;
    console.log(`🔍 canMoveToNext: customer status="${customerStatus}", current department="${currentDepartment}", next dept="${getNextDepartment(currentDepartment)}", result=${result}`);
    return result;
  };

  // Generates the correct button label.
  const getMoveButtonLabel = () => {
    const nextDept = getNextDepartment(currentDepartment);
    if (!nextDept) return "Move"; // Fallback
  
    // Check if the next department is the last one in the workflow.
    const nextDeptIndex = departments.findIndex(d => d.name === nextDept);
    if (nextDeptIndex === departments.length - 1) {
      return "Approve";
    }
    return `Move to ${nextDept}`;
  };

  // --- DIALOG STATE AND HANDLERS ---
  const [dialogOpen, setDialogOpen] = useState(false);
  const [pendingCustomer, setPendingCustomer] = useState<Customer | null>(null);

  const handleMoveClick = (e: React.MouseEvent, customer: Customer) => {
    e.stopPropagation(); // Prevents the row's onClick from firing
    setPendingCustomer(customer);
    setDialogOpen(true);
  };

  // src/components/dashboard/CustomerTable.tsx

const handleConfirmMove = () => {
  console.log("--- Confirming Move ---");
  
  // Log the data you have before the logic runs
  console.log("Current Department:", currentDepartment);
  console.log("All Departments State:", departments);
  console.log("Pending Customer:", pendingCustomer);

  if (pendingCustomer) {
    const nextDepartment = getNextDepartment(currentDepartment);
    
    // Log the result of the key function
    console.log("Calculated Next Department:", nextDepartment);

    if (nextDepartment) {
      console.log("✅ Success: Calling onMoveToNext with customer ID:", pendingCustomer.id);
      onMoveToNext(pendingCustomer.id, nextDepartment);
    } else {
      // This log will tell you exactly why it's failing
      console.error("❌ FAILED: 'nextDepartment' is null. The API call was not made.");
    }
  }
  
  setDialogOpen(false);
  setPendingCustomer(null);
};
  // Search state
  const [search, setSearch] = useState("");
  // Filter customers for the current view (dynamic department names)
  const departmentCustomers = customers
    .filter(customer => customer.assignedDepartment === currentDepartment)
    .filter(customer =>
      customer.name.toLowerCase().includes(search.toLowerCase()) ||
      customer.phone.toLowerCase().includes(search.toLowerCase())
    );

  return (
    <Card className="h-full flex flex-col">
      <CardHeader className="pb-4">
        <div className="flex flex-col gap-2">
          <div className="flex items-center justify-between">
            <CardTitle className="flex items-center gap-2">
              <Users className="w-5 h-5" />
              Active Customers
            </CardTitle>
            <Badge variant="secondary" className="text-sm">
              {departmentCustomers.length} customers
            </Badge>
          </div>
          <div className="flex w-full mt-2">
            <input
              type="text"
              className="border rounded px-3 py-2 w-full text-sm"
              placeholder="Search by name or phone..."
              value={search}
              onChange={e => setSearch(e.target.value)}
            />
          </div>
        </div>
      </CardHeader>
      <CardContent className="p-0 flex-grow overflow-hidden">
        {departmentCustomers.length === 0 ? (
          <div className="flex flex-col items-center justify-center h-full text-center p-6">
            <MessageCircle className="w-12 h-12 text-muted-foreground mx-auto mb-4" />
            <h3 className="text-lg font-semibold mb-2">No active customers</h3>
            <p className="text-muted-foreground">
              No customers are currently assigned to your department.
            </p>
          </div>
        ) : (
          <div className="h-full overflow-y-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="text-center">Customer</TableHead>
                  <TableHead className="text-center">Status</TableHead>
                  <TableHead className="text-center">Last Message</TableHead>
                  <TableHead className="text-center">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {departmentCustomers.map((customer) => {
                  const statusInfo = getStatusInfo(customer.status);
                  const isSelected = selectedCustomerId === customer.id;
                  return (
                    <TableRow
                      key={customer.id}
                      className={`cursor-pointer transition-colors ${
                        isSelected ? 'bg-primary/5 border-l-4 border-l-primary' : 'hover:bg-muted/50'
                      }`}
                      onClick={() => onSelectCustomer(customer)}
                    >
                      <TableCell>
                        <div className="flex items-center gap-5 py-3 px-2 w-full">
                          <Avatar className="w-12 h-12">
                            <AvatarFallback className="bg-primary/10 text-primary text-lg">
                              {customer.name.charAt(0).toUpperCase()}
                            </AvatarFallback>
                          </Avatar>
                          <div className="flex flex-col flex-1 min-w-0">
                            <div className="flex flex-col sm:flex-row sm:items-center gap-1 sm:gap-3">
                              {editingCustomerId === customer.id ? (
                                <div className="flex flex-col sm:flex-row gap-2 w-full">
                                  <input
                                    className="border rounded px-2 py-1 text-base flex-1 min-w-0"
                                    value={editingName}
                                    onChange={e => setEditingName(e.target.value)}
                                    onClick={e => e.stopPropagation()}
                                    style={{maxWidth:'180px'}}
                                  />
                                  <Button size="sm" variant="outline" onClick={async (e) => {
                                    e.stopPropagation();
                                    try {
                                      await updateCustomerName(customer.id, editingName);
                                      setEditingCustomerId(null);
                                      customer.name = editingName;
                                    } catch (err) {
                                      alert("Failed to update name");
                                    }
                                  }}>Save</Button>
                                  <Button size="sm" variant="ghost" onClick={e => { e.stopPropagation(); setEditingCustomerId(null); }}>Cancel</Button>
                                </div>
                              ) : (
                                <div className="flex flex-col sm:flex-row sm:items-center gap-1 sm:gap-2">
                                  <span className="font-semibold text-lg truncate max-w-[140px]">{customer.name}</span>
                                  <Button size="sm" variant="ghost" className="px-2 py-0 text-xs" onClick={e => { e.stopPropagation(); setEditingCustomerId(customer.id); setEditingName(customer.name); }}>Edit</Button>
                                </div>
                              )}
                            </div>
                            <div className="flex items-center gap-2 mt-1 text-sm text-muted-foreground">
                              <Phone className="w-4 h-4" />
                              <span className="truncate">{customer.phone}</span>
                              {customer.unreadCount && customer.unreadCount > 0 && (
                                <Badge variant="destructive" className="ml-2 px-2 py-0.5 text-xs">
                                  {customer.unreadCount}
                                </Badge>
                              )}
                            </div>
                          </div>
                        </div>
                      </TableCell>
                      <TableCell>
                        <Badge className={statusInfo.color}>
                          {statusInfo.label}
                        </Badge>
                      </TableCell>
                      <TableCell>
                        <div className="max-w-48">
                          <p className="text-sm truncate">{customer.lastMessage}</p>
                          <div className="flex items-center gap-1 text-xs text-muted-foreground mt-1">
                            <Clock className="w-3 h-3" />
                            {customer.lastMessageTime}
                          </div>
                        </div>
                      </TableCell>
                      <TableCell className="text-right">
                        {canMoveToNext(customer.status) && (
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={(e) => handleMoveClick(e, customer)}
                            className="gap-2"
                          >
                            {getMoveButtonLabel()}
                            <ArrowRight className="w-4 h-4" />
                          </Button>
                        )}
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </div>
        )}
      </CardContent>
      
      {/* Move Confirmation Dialog */}
      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Move Customer</DialogTitle>
          </DialogHeader>
          <div className="py-4">
            {pendingCustomer && (
              <p>
                Are you sure you want to move <strong>{pendingCustomer.name}</strong> to{" "}
                <strong>{getNextDepartment(currentDepartment)}</strong> department?
              </p>
            )}
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDialogOpen(false)}>
              Cancel
            </Button>
            <Button onClick={handleConfirmMove}>
              Confirm Move
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </Card>
  );
}