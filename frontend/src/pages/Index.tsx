import { useState, useEffect } from "react";
import { LoginForm } from "@/components/auth/LoginForm";
import { AdminDashboard } from "@/components/admin/AdminDashboard";
import { Dashboard } from "@/components/dashboard/Dashboard";
import { Toaster } from "@/components/ui/toaster";

interface UserInfo {
  _id: string;
  name: string;
  username: string;
  department: string;
  role: string;
}

const Index = () => {
  const [isLoggedIn, setIsLoggedIn] = useState(false);
  const [userInfo, setUserInfo] = useState<UserInfo | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  // Restore and validate login state using JWT token
  useEffect(() => {
    const validateSession = async () => {
      const token = localStorage.getItem('token');
      
      if (token) {
        try {
          // Validate JWT token with database
          const response = await fetch(`http://localhost:3000/auth/validate`, {
            method: "POST",
            headers: { 
              "Content-Type": "application/json",
              "Authorization": `Bearer ${token}`
            }
          });

          if (response.ok) {
            const data = await response.json();
            if (data.success) {
              // Update with fresh data from database
              const freshUserInfo = {
                _id: data.user.id,
                name: data.user.name,
                username: data.user.username,
                department: data.user.role === "admin" ? "admin" : data.user.department.name,
                role: data.user.role
              };
              setUserInfo(freshUserInfo);
              setIsLoggedIn(true);
              // Update localStorage with fresh data
              localStorage.setItem('userInfo', JSON.stringify(freshUserInfo));
            } else {
              // Token invalid, clear localStorage
              localStorage.removeItem('token');
              localStorage.removeItem('userInfo');
              localStorage.removeItem('isLoggedIn');
            }
          } else {
            // Server error or token expired, clear session
            localStorage.removeItem('token');
            localStorage.removeItem('userInfo');
            localStorage.removeItem('isLoggedIn');
          }
        } catch (error) {
          // Network error, clear session
          localStorage.removeItem('token');
          localStorage.removeItem('userInfo');
          localStorage.removeItem('isLoggedIn');
        }
      }
      setIsLoading(false);
    };

    validateSession();
  }, []);

  const handleLogin = (userInfo: UserInfo) => {
    setUserInfo(userInfo);
    setIsLoggedIn(true);
    // Save to localStorage
    localStorage.setItem('userInfo', JSON.stringify(userInfo));
    localStorage.setItem('isLoggedIn', 'true');
  };

  const handleLogout = async () => {
    const token = localStorage.getItem('token');
    
    // Call logout endpoint if token exists
    if (token) {
      try {
        await fetch(`http://localhost:3000/auth/logout`, {
          method: "POST",
          headers: { 
            "Content-Type": "application/json",
            "Authorization": `Bearer ${token}`
          }
        });
      } catch (error) {
        console.error('Logout error:', error);
      }
    }
    
    // Clear all session data
    setIsLoggedIn(false);
    setUserInfo(null);
    localStorage.removeItem('token');
    localStorage.removeItem('userInfo');
    localStorage.removeItem('isLoggedIn');
  };

  // Show loading state while checking localStorage
  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary mx-auto"></div>
          <p className="mt-2 text-sm text-muted-foreground">Loading...</p>
        </div>
      </div>
    );
  }

  if (!isLoggedIn || !userInfo) {
    return (
      <>
        <LoginForm onLogin={handleLogin} />
        <Toaster />
      </>
    );
  }

  // Show admin dashboard for admin users, staff dashboard for staff
  if (userInfo.role === "admin") {
    return (
      <>
        <AdminDashboard onLogout={handleLogout} />
        <Toaster />
      </>
    );
  }
  
  return (
    <>
      <Dashboard 
        user={userInfo}
        currentDepartment={userInfo.department}
        onLogout={handleLogout}
      />
      <Toaster />
    </>
  );
};

export default Index;
