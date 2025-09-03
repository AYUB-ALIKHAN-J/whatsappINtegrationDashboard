import { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Plus, Users, Building2, LogOut, Trash2, Edit, UserCog, MessageCircle } from "lucide-react";
// Dialog components already imported below, so remove duplicate import
import { fetchMessages } from "@/lib/api";
import { ChatInterface } from "@/components/dashboard/ChatInterface";
import { toast } from "@/hooks/use-toast";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
  DialogClose
} from "@/components/ui/dialog";

interface AdminDashboardProps {
  onLogout: () => void;
}

interface Department {
  _id: string;
  name: string;
  order: number;
  isActive: boolean;
}

interface Staff {
  _id: string;
  name: string;
  username: string;
  department: string;
  isActive: boolean;
  password?: string; // Optional for editing
}

interface Customer {
  _id: string;
  name: string;
  phone: string;
  current_department_id: string;
  status: string;
}

export function AdminDashboard({ onLogout }: AdminDashboardProps) {
  // Chat dialog state/hooks must be inside the component
  const [chatCustomer, setChatCustomer] = useState<Customer | null>(null);
  const [chatMessages, setChatMessages] = useState<any[]>([]);
  const [chatLoading, setChatLoading] = useState(false);
  // Fetch messages for chat dialog
  const openChat = async (customer: Customer) => {
    setChatCustomer(customer);
    setChatLoading(true);
    try {
      const msgs = await fetchMessages(customer._id);
      setChatMessages(msgs);
    } catch (e) {
      setChatMessages([]);
    }
    setChatLoading(false);
  };
  const [departments, setDepartments] = useState<Department[]>([]);
  const [staff, setStaff] = useState<Staff[]>([]);
  const [customers, setCustomers] = useState<Customer[]>([]);
  // Search state for staff and customers
  const [staffSearch, setStaffSearch] = useState("");
  const [customerSearch, setCustomerSearch] = useState("");
  const [newDepartment, setNewDepartment] = useState({ name: "", order: 1 });
  const [newStaff, setNewStaff] = useState({ name: "", username: "", password: "", department: "" });
  const [isLoading, setIsLoading] = useState(false);
  const [editingDepartment, setEditingDepartment] = useState<Department | null>(null);
  const [editingStaff, setEditingStaff] = useState<Staff | null>(null);
  const [reassigningCustomer, setReassigningCustomer] = useState<Customer | null>(null);

  useEffect(() => {
    fetchDepartments();
    fetchStaff();
    fetchCustomers();
  }, []);

  const fetchDepartments = async () => {
    try {
      const response = await fetch("http://localhost:3000/admin/departments");
      const data = await response.json();
      if (data.success) {
        setDepartments(data.departments);
      }
    } catch (error) {
      toast({ title: "Error", description: "Failed to fetch departments", variant: "destructive" });
    }
  };

  const fetchStaff = async () => {
    try {
      const response = await fetch("http://localhost:3000/admin/staff");
      const data = await response.json();
      if (data.success) {
        setStaff(data.staff);
      }
    } catch (error) {
      toast({ title: "Error", description: "Failed to fetch staff", variant: "destructive" });
    }
  };

  const fetchCustomers = async () => {
    try {
      const response = await fetch("http://localhost:3000/admin/customers");
      const data = await response.json();
      if (data.success) {
        setCustomers(data.customers);
      }
    } catch (error) {
      toast({ title: "Error", description: "Failed to fetch customers", variant: "destructive" });
    }
  };

  const handleCreateDepartment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newDepartment.name) return;

    setIsLoading(true);
    try {
      const response = await fetch("http://localhost:3000/admin/departments", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(newDepartment)
      });

      const data = await response.json();
      if (data.success) {
        toast({ title: "Success", description: "Department created successfully" });
        setNewDepartment({ name: "", order: 1 });
        fetchDepartments();
      } else {
        toast({ title: "Error", description: data.message, variant: "destructive" });
      }
    } catch (error) {
      toast({ title: "Error", description: "Failed to create department", variant: "destructive" });
    }
    setIsLoading(false);
  };

  const handleDeleteDepartment = async (departmentId: string) => {
    if (!window.confirm("Are you sure you want to delete this department?")) return;

    try {
      const response = await fetch(`http://localhost:3000/admin/departments/${departmentId}`, {
        method: "DELETE"
      });
      const data = await response.json();
      if (data.success) {
        toast({ title: "Success", description: "Department deleted successfully" });
        fetchDepartments();
      } else {
        toast({ title: "Error", description: data.message, variant: "destructive" });
      }
    } catch (error) {
      toast({ title: "Error", description: "Failed to delete department", variant: "destructive" });
    }
  };

  const handleUpdateDepartment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingDepartment) return;

    try {
      const response = await fetch(`http://localhost:3000/admin/departments/${editingDepartment._id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: editingDepartment.name, order: editingDepartment.order })
      });
      const data = await response.json();
      if (data.success) {
        toast({ title: "Success", description: "Department updated successfully" });
        fetchDepartments();
        setEditingDepartment(null);
      } else {
        toast({ title: "Error", description: data.message, variant: "destructive" });
      }
    } catch (error) {
      toast({ title: "Error", description: "Failed to update department", variant: "destructive" });
    }
  };

  const handleCreateStaff = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newStaff.name || !newStaff.username || !newStaff.password || !newStaff.department) return;

    setIsLoading(true);
    try {
      const response = await fetch("http://localhost:3000/admin/staff", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(newStaff)
      });

      const data = await response.json();
      if (data.success) {
        toast({ title: "Success", description: "Staff member created successfully" });
        setNewStaff({ name: "", username: "", password: "", department: "" });
        fetchStaff();
      } else {
        toast({ title: "Error", description: data.message, variant: "destructive" });
      }
    } catch (error) {
      toast({ title: "Error", description: "Failed to create staff member", variant: "destructive" });
    }
    setIsLoading(false);
  };

  const handleDeleteStaff = async (staffId: string) => {
    if (!window.confirm("Are you sure you want to delete this staff member?")) return;

    try {
      const response = await fetch(`http://localhost:3000/admin/staff/${staffId}`, {
        method: "DELETE"
      });
      const data = await response.json();
      if (data.success) {
        toast({ title: "Success", description: "Staff member deleted successfully" });
        fetchStaff();
      } else {
        toast({ title: "Error", description: data.message, variant: "destructive" });
      }
    } catch (error) {
      toast({ title: "Error", description: "Failed to delete staff member", variant: "destructive" });
    }
  };

  const handleUpdateStaff = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingStaff) return;

    try {
      const response = await fetch(`http://localhost:3000/admin/staff/${editingStaff._id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: editingStaff.name,
          username: editingStaff.username,
          department: editingStaff.department
        })
      });
      const data = await response.json();
      if (data.success) {
        toast({ title: "Success", description: "Staff updated successfully" });
        fetchStaff();
        setEditingStaff(null);
      } else {
        toast({ title: "Error", description: data.message, variant: "destructive" });
      }
    } catch (error) {
      toast({ title: "Error", description: "Failed to update staff member", variant: "destructive" });
    }
  };

  const handleReassignCustomer = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!reassigningCustomer) return;

    try {
      const response = await fetch(`http://localhost:3000/admin/customers/${reassigningCustomer._id}/reassign`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ departmentId: reassigningCustomer.current_department_id })
      });
      const data = await response.json();
      if (data.success) {
        toast({ title: "Success", description: "Customer reassigned successfully" });
        fetchCustomers();
        setReassigningCustomer(null);
      } else {
        toast({ title: "Error", description: data.message, variant: "destructive" });
      }
    } catch (error) {
      toast({ title: "Error", description: "Failed to reassign customer", variant: "destructive" });
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 to-indigo-100">
      <div className="container mx-auto px-4 py-8">
        {/* Header */}
        <div className="flex justify-between items-center mb-8">
          <div className="flex items-center space-x-3">
            <Building2 className="h-8 w-8 text-blue-600" />
            <h1 className="text-3xl font-bold text-gray-900">Admin Dashboard</h1>
          </div>
          <Button onClick={onLogout} variant="outline">
            <LogOut className="mr-2 h-4 w-4" /> Logout
          </Button>
        </div>

        <Tabs defaultValue="departments">
          <TabsList className="grid w-full grid-cols-3">
            <TabsTrigger value="departments">
              <Building2 className="mr-2 h-4 w-4" /> Departments
            </TabsTrigger>
            <TabsTrigger value="staff">
              <Users className="mr-2 h-4 w-4" /> Staff
            </TabsTrigger>
            <TabsTrigger value="customers">
              <UserCog className="mr-2 h-4 w-4" /> Customers
            </TabsTrigger>
          </TabsList>
          <TabsContent value="departments">
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              {/* Create Department */}
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center space-x-2">
                    <Plus className="h-5 w-5" />
                    <span>Create Department</span>
                  </CardTitle>
                  <CardDescription>
                    Add a new department to the workflow
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  <form onSubmit={handleCreateDepartment} className="space-y-4">
                    <div>
                      <Label htmlFor="dept-name">Department Name</Label>
                      <Input
                        id="dept-name"
                        value={newDepartment.name}
                        onChange={(e) => setNewDepartment({ ...newDepartment, name: e.target.value })}
                        placeholder="e.g., Customer Service"
                      />
                    </div>
                    <div>
                      <Label htmlFor="dept-order">Order</Label>
                      <Input
                        id="dept-order"
                        type="number"
                        value={newDepartment.order}
                        onChange={(e) => setNewDepartment({ ...newDepartment, order: parseInt(e.target.value) || 1 })}
                        min="1"
                      />
                    </div>
                    <Button type="submit" disabled={isLoading} className="w-full">
                      {isLoading ? "Creating..." : "Create Department"}
                    </Button>
                  </form>
                </CardContent>
              </Card>

              {/* Departments List */}
              <Card>
                <CardHeader>
                  <CardTitle>Departments ({departments.length})</CardTitle>
                </CardHeader>
                <CardContent>
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Name</TableHead>
                        <TableHead>Order</TableHead>
                        <TableHead>Status</TableHead>
                        <TableHead>Actions</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {departments.map((dept) => (
                        <TableRow key={dept._id}>
                          <TableCell className="font-medium">{dept.name}</TableCell>
                          <TableCell>{dept.order}</TableCell>
                          <TableCell>
                            <Badge variant={dept.isActive ? "default" : "outline"}>
                              {dept.isActive ? "Active" : "Inactive"}
                            </Badge>
                          </TableCell>
                          <TableCell className="text-right">
                            <Button variant="ghost" size="icon" onClick={() => setEditingDepartment(dept)}>
                              <Edit className="h-4 w-4" />
                            </Button>
                            <Button
                              variant="ghost"
                              size="icon"
                              className="text-red-500"
                              onClick={() => handleDeleteDepartment(dept._id)}
                            >
                              <Trash2 className="h-4 w-4" />
                            </Button>
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </CardContent>
              </Card>
            </div>
          </TabsContent>

          <TabsContent value="staff">
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              {/* Create Staff */}
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center space-x-2">
                    <Plus className="h-5 w-5" />
                    <span>Create Staff Member</span>
                  </CardTitle>
                  <CardDescription>
                    Add a new staff member to a department
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  <form onSubmit={handleCreateStaff} className="space-y-4">
                    <div>
                      <Label htmlFor="staff-name">Full Name</Label>
                      <Input
                        id="staff-name"
                        value={newStaff.name}
                        onChange={(e) => setNewStaff({ ...newStaff, name: e.target.value })}
                        placeholder="e.g., John Doe"
                      />
                    </div>
                    <div>
                      <Label htmlFor="staff-username">Username</Label>
                      <Input
                        id="staff-username"
                        value={newStaff.username}
                        onChange={(e) => setNewStaff({ ...newStaff, username: e.target.value })}
                        placeholder="e.g., john.doe"
                      />
                    </div>
                    <div>
                      <Label htmlFor="staff-password">Password</Label>
                      <Input
                        id="staff-password"
                        type="password"
                        value={newStaff.password}
                        onChange={(e) => setNewStaff({ ...newStaff, password: e.target.value })}
                        placeholder="Password"
                      />
                    </div>
                    <div>
                      <Label htmlFor="staff-department">Department</Label>
                      <select
                        id="staff-department"
                        value={newStaff.department}
                        onChange={(e) => setNewStaff({ ...newStaff, department: e.target.value })}
                        className="w-full p-2 border rounded-md"
                      >
                        <option value="">Select Department</option>
                        {departments.map((dept) => (
                          <option key={dept._id} value={dept._id}>
                            {dept.name}
                          </option>
                        ))}
                      </select>
                    </div>
                    <Button type="submit" disabled={isLoading} className="w-full">
                      {isLoading ? "Creating..." : "Create Staff Member"}
                    </Button>
                  </form>
                </CardContent>
              </Card>

              {/* Staff List */}
              <Card>
                <CardHeader>
                  <CardTitle>Staff Members ({staff.length})</CardTitle>
                </CardHeader>
                <CardContent>
                  {/* Staff Search Input */}
                  <div className="mb-4">
                    <Input
                      type="text"
                      placeholder="Search staff by name or username..."
                      value={staffSearch}
                      onChange={e => setStaffSearch(e.target.value)}
                      className="w-full max-w-xs"
                    />
                  </div>
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Name</TableHead>
                        <TableHead>Username</TableHead>
                        <TableHead>Department</TableHead>
                        <TableHead>Status</TableHead>
                        <TableHead>Actions</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {staff
                        .filter((s) => {
                          const term = staffSearch.trim().toLowerCase();
                          if (!term) return true;
                          return (
                            s.name.toLowerCase().includes(term) ||
                            s.username.toLowerCase().includes(term)
                          );
                        })
                        .map((s) => {
                        // Find the department name from the department ID
                        const departmentName = departments.find(dept => dept._id === s.department)?.name || 'Unknown';
                      
                        return (
                          <TableRow key={s._id}>
                            <TableCell className="font-medium">{s.name}</TableCell>
                            <TableCell>{s.username}</TableCell>
                            <TableCell>{departmentName}</TableCell>
                            <TableCell>
                              <Badge variant={s.isActive ? "default" : "outline"}>
                                {s.isActive ? "Active" : "Inactive"}
                              </Badge>
                            </TableCell>
                            <TableCell className="text-right">
                              <Button variant="ghost" size="icon" onClick={() => setEditingStaff(s)}>
                                <Edit className="h-4 w-4" />
                              </Button>
                              <Button
                                variant="ghost"
                                size="icon"
                                className="text-red-500"
                                onClick={() => handleDeleteStaff(s._id)}
                              >
                                <Trash2 className="h-4 w-4" />
                              </Button>
                            </TableCell>
                          </TableRow>
                        );
                      })}
                    </TableBody>
                  </Table>
                </CardContent>
              </Card>
            </div>
          </TabsContent>

          <TabsContent value="customers">
            <Card>
              <CardHeader>
                <CardTitle>Manage Customers</CardTitle>
                <CardDescription>Reassign customers to different departments if needed.</CardDescription>
              </CardHeader>
              <CardContent>
                {/* Customer Search Input */}
                <div className="mb-4">
                  <Input
                    type="text"
                    placeholder="Search customers by name or phone..."
                    value={customerSearch}
                    onChange={e => setCustomerSearch(e.target.value)}
                    className="w-full max-w-xs"
                  />
                </div>
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Name</TableHead>
                      <TableHead>Phone</TableHead>
                      {/* <TableHead>Current Department</TableHead> */}
                      <TableHead>Status</TableHead>
                      <TableHead className="text-right">Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {customers
                      .filter((customer) => {
                        const term = customerSearch.trim().toLowerCase();
                        if (!term) return true;
                        return (
                          customer.name.toLowerCase().includes(term) ||
                          customer.phone.toLowerCase().includes(term)
                        );
                      })
                      .map((customer) => (
                      <TableRow key={customer._id}>
                        <TableCell>{customer.name}</TableCell>
                        <TableCell>{customer.phone}</TableCell>
                        {/* <TableCell>
                          {departments.find((d) => d._id === customer.current_department_id)?.name || "N/A"}
                        </TableCell> */}
                        <TableCell>
                          <Badge>{customer.status}</Badge>
                        </TableCell>
                        <TableCell className="text-right flex gap-2 justify-end">
                          <Button variant="outline" size="sm" onClick={() => setReassigningCustomer(customer)}>
                            Reassign
                          </Button>
                          <Button variant="ghost" size="icon" title="View Chat" onClick={() => openChat(customer)}>
                            <MessageCircle className="w-5 h-5" />
                          </Button>
                        </TableCell>
      {/* Chat Dialog */}
      <Dialog open={!!chatCustomer} onOpenChange={() => setChatCustomer(null)}>
        <DialogContent className="max-w-2xl w-full">
          <DialogHeader>
            <DialogTitle>Chat with {chatCustomer?.name}</DialogTitle>
          </DialogHeader>
          {chatCustomer && (
            chatLoading ? (
              <div className="p-8 text-center">Loading chat...</div>
            ) : (
              <ChatInterface
                customer={{
                  id: chatCustomer._id,
                  name: chatCustomer.name,
                  phone: chatCustomer.phone,
                  status: chatCustomer.status as any
                }}
                messages={chatMessages}
                setMessages={setChatMessages}
                currentUser="Admin"
                currentDepartment={chatCustomer.status}
                onSendMessage={() => {}}
              />
            )
          )}
        </DialogContent>
      </Dialog>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>

        {/* Edit Department Dialog */}
        <Dialog open={!!editingDepartment} onOpenChange={() => setEditingDepartment(null)}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Edit Department</DialogTitle>
              <DialogDescription>
                Modify the details of the department.
              </DialogDescription>
            </DialogHeader>
            {editingDepartment && (
              <form onSubmit={handleUpdateDepartment}>
                <div className="grid gap-4 py-4">
                  <div className="grid grid-cols-4 items-center gap-4">
                    <Label htmlFor="deptName" className="text-right">
                      Department Name
                    </Label>
                    <Input
                      id="deptName"
                      value={editingDepartment.name}
                      onChange={(e) => setEditingDepartment({ ...editingDepartment, name: e.target.value })}
                      className="col-span-3"
                    />
                  </div>
                  <div className="grid grid-cols-4 items-center gap-4">
                    <Label htmlFor="deptOrder" className="text-right">
                      Order
                    </Label>
                    <Input
                      id="deptOrder"
                      type="number"
                      value={editingDepartment.order}
                      onChange={(e) => setEditingDepartment({ ...editingDepartment, order: parseInt(e.target.value) || 1 })}
                      min="1"
                      className="col-span-3"
                    />
                  </div>
                </div>
                <DialogFooter>
                  <DialogClose asChild>
                    <Button type="button" variant="secondary">
                      Cancel
                    </Button>
                  </DialogClose>
                  <Button type="submit">Update Department</Button>
                </DialogFooter>
              </form>
            )}
          </DialogContent>
        </Dialog>

        {/* Reassign Customer Dialog */}
        <Dialog open={!!reassigningCustomer} onOpenChange={() => setReassigningCustomer(null)}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Reassign Customer</DialogTitle>
              <DialogDescription>
                Move {reassigningCustomer?.name} to a different department.
              </DialogDescription>
            </DialogHeader>
            {reassigningCustomer && (
              <form onSubmit={handleReassignCustomer}>
                <div className="grid gap-4 py-4">
                  <div className="grid grid-cols-4 items-center gap-4">
                    <Label htmlFor="customerDepartment" className="text-right">
                      New Department
                    </Label>
                    <select
                      id="customerDepartment"
                      value={reassigningCustomer.current_department_id}
                      onChange={(e) =>
                        setReassigningCustomer({ ...reassigningCustomer, current_department_id: e.target.value })
                      }
                      className="col-span-3 flex h-10 w-full items-center justify-between rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50"
                    >
                      <option value="">Select Department</option>
                      {departments.map((dept) => (
                        <option key={dept._id} value={dept._id}>
                          {dept.name}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
                <DialogFooter>
                  <DialogClose asChild>
                    <Button type="button" variant="secondary">
                      Cancel
                    </Button>
                  </DialogClose>
                  <Button type="submit">Reassign</Button>
                </DialogFooter>
              </form>
            )}
          </DialogContent>
        </Dialog>

        {/* Edit Staff Dialog */}
        <Dialog open={!!editingStaff} onOpenChange={() => setEditingStaff(null)}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Edit Staff Member</DialogTitle>
              <DialogDescription>
                Update staff member information.
              </DialogDescription>
            </DialogHeader>
            {editingStaff && (
              <form onSubmit={handleUpdateStaff}>
                <div className="grid gap-4 py-4">
                  <div className="grid grid-cols-4 items-center gap-4">
                    <Label htmlFor="editStaffName" className="text-right">
                      Name
                    </Label>
                    <Input
                      id="editStaffName"
                      value={editingStaff.name}
                      onChange={(e) => setEditingStaff({ ...editingStaff, name: e.target.value })}
                      className="col-span-3"
                    />
                  </div>
                  <div className="grid grid-cols-4 items-center gap-4">
                    <Label htmlFor="editStaffUsername" className="text-right">
                      Username
                    </Label>
                    <Input
                      id="editStaffUsername"
                      value={editingStaff.username}
                      onChange={(e) => setEditingStaff({ ...editingStaff, username: e.target.value })}
                      className="col-span-3"
                    />
                  </div>
                  <div className="grid grid-cols-4 items-center gap-4">
                    <Label htmlFor="editStaffPassword" className="text-right">
                      Password
                    </Label>
                    <Input
                      id="editStaffPassword"
                      type="password"
                      placeholder="Leave blank to keep current password"
                      value={editingStaff.password || ""}
                      onChange={(e) => setEditingStaff({ ...editingStaff, password: e.target.value })}
                      className="col-span-3"
                    />
                  </div>
                  <div className="grid grid-cols-4 items-center gap-4">
                    <Label htmlFor="editStaffDepartment" className="text-right">
                      Department
                    </Label>
                    <select
                      id="editStaffDepartment"
                      value={editingStaff.department}
                      onChange={(e) => setEditingStaff({ ...editingStaff, department: e.target.value })}
                      className="col-span-3 flex h-10 w-full items-center justify-between rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50"
                    >
                      <option value="">Select Department</option>
                      {departments.map((dept) => (
                        <option key={dept._id} value={dept._id}>
                          {dept.name}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
                <DialogFooter>
                  <DialogClose asChild>
                    <Button type="button" variant="secondary">
                      Cancel
                    </Button>
                  </DialogClose>
                  <Button type="submit">Update Staff</Button>
                </DialogFooter>
              </form>
            )}
          </DialogContent>
        </Dialog>
      </div>
    </div>
  );
}
