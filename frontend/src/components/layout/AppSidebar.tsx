import { useState, useEffect } from "react";
import { 
  Users, 
  Settings, 
  MessageCircle, 
  UserCheck, 
  Workflow,
  ChevronDown,
  LogOut 
} from "lucide-react";
import {
  Sidebar,
  SidebarContent,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarTrigger,
  useSidebar,
} from "@/components/ui/sidebar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { fetchDepartments, fetchDepartmentCounts } from "@/lib/api";

interface AppSidebarProps {
  currentDepartment: string;
  userEmail: string;
  onLogout: () => void;
  customerCounts: {
    welcome: number;
    process: number;
    approval: number;
  };
}

export function AppSidebar({ 
  currentDepartment, 
  userEmail, 
  onLogout,
  customerCounts 
}: AppSidebarProps) {
  const { state } = useSidebar();
  const collapsed = state === "collapsed";

  const [departments, setDepartments] = useState<any[]>([]);
  const [deptCounts, setDeptCounts] = useState<Record<string, number>>({});
  useEffect(() => {
    fetchDepartments().then((depts) => {
      setDepartments(
        depts.map((d: any) => ({
          ...d,
          icon: d.name === "Welcome" ? Users : d.name === "Process" ? Workflow : UserCheck,
          color:
            d.name === "Welcome"
              ? "bg-status-welcome text-white"
              : d.name === "Process"
              ? "bg-status-process text-white"
              : "bg-status-approval text-white",
          id: d.name.toLowerCase(),
          dbName: d.name,
        }))
      );
    });
    fetchDepartmentCounts().then(setDeptCounts);
  }, []);

  const getDepartmentDisplayName = (dept: string) => {
    // First try to match by dbName (exact match from database)
    const departmentByDbName = departments.find(d => d.dbName === dept);
    if (departmentByDbName) return departmentByDbName.name;
    
    // Then try to match by id (case-insensitive)
    const departmentById = departments.find(d => d.id.toLowerCase() === dept.toLowerCase());
    return departmentById?.name || "Unknown Department";
  };

  const getCurrentDepartmentData = (dept: string) => {
    // First try to match by dbName (exact match from database)
    const departmentByDbName = departments.find(d => d.dbName === dept);
    if (departmentByDbName) return departmentByDbName;
    
    // Then try to match by id (case-insensitive)
    return departments.find(d => d.id.toLowerCase() === dept.toLowerCase());
  };

  const currentDeptData = getCurrentDepartmentData(currentDepartment);

  return (
    <Sidebar className={`${collapsed ? "w-16" : "w-64"} border-r bg-card/50`}>
      <SidebarContent>
        <div className="p-4 border-b">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-gradient-to-br from-primary to-primary/80 rounded-lg flex items-center justify-center">
              <MessageCircle className="w-6 h-6 text-primary-foreground" />
            </div>
            {!collapsed && (
              <div>
                <h2 className="font-semibold text-lg">Dhanam Finance</h2>
                <p className="text-xs text-muted-foreground">Customer Workflow</p>
              </div>
            )}
          </div>
        </div>

        <SidebarGroup>
          <SidebarGroupLabel>Your Department</SidebarGroupLabel>
          <SidebarGroupContent>
            <SidebarMenu>
              <SidebarMenuItem>
                <div className="px-3 py-2 rounded-lg bg-primary/10 border border-primary/20">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      {currentDeptData?.icon && (
                        <div className="w-6 h-6 rounded bg-primary/20 flex items-center justify-center">
                          <currentDeptData.icon className="w-4 h-4 text-primary" />
                        </div>
                      )}
                      {!collapsed && (
                        <span className="font-medium text-sm">
                          {getDepartmentDisplayName(currentDepartment)}
                        </span>
                      )}
                    </div>
                    {!collapsed && (
                      <Badge variant="secondary" className="text-xs">
                        {currentDeptData ? deptCounts[currentDeptData.dbName] || 0 : 0} active
                      </Badge>
                    )}
                  </div>
                </div>
              </SidebarMenuItem>
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>

        <SidebarGroup>
          <SidebarGroupLabel>All Departments</SidebarGroupLabel>
          <SidebarGroupContent>
            <SidebarMenu>
              {departments.map((dept) => (
                <SidebarMenuItem key={dept.id}>
                  <div className={`px-3 py-2 rounded-lg ${
                    dept.id === currentDeptData?.id 
                      ? 'bg-primary/10 border border-primary/20' 
                      : 'bg-muted/50'
                  }`}>
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <div className={`w-6 h-6 rounded ${dept.color} flex items-center justify-center`}>
                          <dept.icon className="w-4 h-4" />
                        </div>
                        {!collapsed && (
                          <span className="text-sm font-medium">{dept.name}</span>
                        )}
                      </div>
                      {!collapsed && (
                        <Badge variant="outline" className="text-xs">
                          {deptCounts[dept.dbName] || 0}
                        </Badge>
                      )}
                    </div>
                  </div>
                </SidebarMenuItem>
              ))}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>

        <div className="mt-auto p-4 border-t">
          <div className="flex items-center gap-3 mb-3">
            <div className="w-8 h-8 bg-gradient-to-br from-muted to-muted/80 rounded-full flex items-center justify-center">
              <span className="text-sm font-medium">
                {userEmail.charAt(0).toUpperCase()}
              </span>
            </div>
            {!collapsed && (
              <div className="flex-1">
                <p className="text-sm font-medium truncate">{userEmail}</p>
                <p className="text-xs text-muted-foreground">
                  {getDepartmentDisplayName(currentDepartment)}
                </p>
              </div>
            )}
          </div>
          <Button 
            variant="outline" 
            size="sm" 
            onClick={onLogout}
            className="w-full"
          >
            <LogOut className="w-4 h-4" />
            {!collapsed && <span className="ml-2">Sign Out</span>}
          </Button>
        </div>
      </SidebarContent>
    </Sidebar>
  );
}