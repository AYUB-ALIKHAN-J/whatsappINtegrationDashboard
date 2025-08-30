import { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { MessageCircle, User, Shield } from "lucide-react";
import { toast } from "@/hooks/use-toast";

interface LoginFormProps {
  onLogin: (userInfo: { _id: string; name: string; username: string; department: string; role: string }) => void;
}

export function LoginForm({ onLogin }: LoginFormProps) {
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [loginType, setLoginType] = useState<"staff" | "admin">("staff");

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!username || !password) return;

    setIsLoading(true);
    
    try {
      const endpoint = loginType === "admin" ? "/auth/admin/login" : "/auth/staff/login";
      const response = await fetch(`http://localhost:3000${endpoint}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username, password })
      });

      const data = await response.json();

      if (data.success) {
        // Store JWT token
        localStorage.setItem('token', data.token);
        
        if (loginType === "admin") {
          onLogin({
            _id: data.user.id,
            name: data.user.name,
            username: data.user.username,
            department: "admin",
            role: "admin"
          });
        } else {
          onLogin({
            _id: data.user.id,
            name: data.user.name,
            username: data.user.username,
            department: data.user.department.name,
            role: "staff"
          });
        }
        
        toast({
          title: "Login Successful",
          description: `Welcome back, ${data.user.name}!`
        });
      } else {
        toast({
          title: "Login Failed",
          description: data.message || "Invalid credentials",
          variant: "destructive"
        });
      }
    } catch (error) {
      console.error("Login error:", error);
      toast({
        title: "Login Error",
        description: "Unable to connect to server",
        variant: "destructive"
      });
    }
    
    setIsLoading(false);
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-primary/5 via-background to-accent/5">
      <Card className="w-full max-w-md shadow-xl border-0 bg-card/80 backdrop-blur-sm">
        <CardHeader className="text-center space-y-4">
          <div className="mx-auto w-16 h-16 bg-gradient-to-br from-primary to-primary/80 rounded-xl flex items-center justify-center">
            {loginType === "admin" ? <Shield className="w-8 h-8 text-primary-foreground" /> : <MessageCircle className="w-8 h-8 text-primary-foreground" />}
          </div>
          <div>
            <CardTitle className="text-2xl font-bold">
              {loginType === "admin" ? "Admin Dashboard" : "Staff Dashboard"}
            </CardTitle>
            <CardDescription className="text-base">
              {loginType === "admin" ? "Manage departments and staff" : "Access your department workflow"}
            </CardDescription>
          </div>
        </CardHeader>
        <CardContent>
          <div className="flex mb-4 bg-muted p-1 rounded-lg">
            <button
              type="button"
              onClick={() => setLoginType("staff")}
              className={`flex-1 py-2 px-4 rounded-md transition-all ${
                loginType === "staff" ? "bg-background shadow-sm" : "hover:bg-background/50"
              }`}
            >
              <User className="w-4 h-4 inline mr-2" />
              Staff
            </button>
            <button
              type="button"
              onClick={() => setLoginType("admin")}
              className={`flex-1 py-2 px-4 rounded-md transition-all ${
                loginType === "admin" ? "bg-background shadow-sm" : "hover:bg-background/50"
              }`}
            >
              <Shield className="w-4 h-4 inline mr-2" />
              Admin
            </button>
          </div>
          
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="username">Username</Label>
              <Input
                id="username"
                type="text"
                placeholder={loginType === "admin" ? "Admin username" : "Staff username"}
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                required
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="password">Password</Label>
              <Input
                id="password"
                type="password"
                placeholder="Enter your password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
              />
            </div>
            <Button 
              type="submit" 
              className="w-full bg-gradient-to-r from-primary to-primary/90 hover:from-primary/90 hover:to-primary/80 transition-all duration-200"
              disabled={!username || !password || isLoading}
            >
              {isLoading ? "Signing in..." : `Sign In as ${loginType === "admin" ? "Admin" : "Staff"}`}
            </Button>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}