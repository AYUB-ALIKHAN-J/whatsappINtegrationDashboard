import { useState, useEffect } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { fetchDepartments } from "@/lib/api";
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
  useEffect(() => {
    fetchDepartments().then(setDepartments);
  }, []);

  // --- REFINED HELPER LOGIC ---

  // Gets the name of the next department, or null if it's the last one.
  const getNextDepartment = (currentDept: string) => {
    if (!departments.length) return null;
    const currentIndex = departments.findIndex((d) => d.name === currentDept);
    if (currentIndex === -1 || currentIndex >= departments.length - 1) {
      return null;
    }
    return departments[currentIndex + 1].name;
  };

  // Determines if the "Move" button should be visible.
  const canMoveToNext = (customerStatus: string) => {
    // The button should only show if the customer is in the current department
    // AND there is a next department to move to.
    return customerStatus === currentDepartment && getNextDepartment(currentDepartment) !== null;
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

  const handleConfirmMove = () => {
    if (pendingCustomer) {
      const nextDepartment = getNextDepartment(currentDepartment);
      if (nextDepartment) {
        onMoveToNext(pendingCustomer.id, nextDepartment);
      }
    }
    setDialogOpen(false);
    setPendingCustomer(null);
  };

  // Filter customers for the current view (dynamic department names)
  const departmentCustomers = customers.filter(customer => customer.assignedDepartment === currentDepartment);

  return (
    <Card className="h-full flex flex-col">
      <CardHeader className="pb-4">
        <div className="flex items-center justify-between">
          <CardTitle className="flex items-center gap-2">
            <Users className="w-5 h-5" />
            Active Customers
          </CardTitle>
          <Badge variant="secondary" className="text-sm">
            {departmentCustomers.length} customers
          </Badge>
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
                  <TableHead>Customer</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Last Message</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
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
                        <div className="flex items-center gap-3">
                          <Avatar className="w-8 h-8">
                            <AvatarFallback className="bg-primary/10 text-primary">
                              {customer.name.charAt(0).toUpperCase()}
                            </AvatarFallback>
                          </Avatar>
                          <div>
                            <p className="font-medium">{customer.name}</p>
                            <div className="flex items-center gap-1 text-sm text-muted-foreground">
                              <Phone className="w-3 h-3" />
                              {customer.phone}
                            </div>
                          </div>
                          {customer.unreadCount && customer.unreadCount > 0 && (
                            <Badge variant="destructive" className="ml-auto">
                              {customer.unreadCount}
                            </Badge>
                          )}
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
      {/* Confirmation Dialog - Placed outside the map loop for efficiency */}
      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Confirm Action</DialogTitle>
          </DialogHeader>
          <div className="py-4">
            {pendingCustomer && (
              <p>
                Are you sure you want to move{' '}
                <b className="font-semibold">{pendingCustomer.name}</b> to the next department?
              </p>
            )}
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDialogOpen(false)}>
              Cancel
            </Button>
            <Button onClick={handleConfirmMove}>
              Confirm
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </Card>
  );
}