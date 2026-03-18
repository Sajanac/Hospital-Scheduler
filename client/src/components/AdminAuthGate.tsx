import { useState, useCallback, useEffect, type ReactNode } from "react";
import { apiRequest, setAdminToken, getAdminToken } from "@/lib/queryClient";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Lock, LogOut, AlertCircle } from "lucide-react";
import { useTheme } from "@/components/ThemeProvider";
import { Moon, Sun } from "lucide-react";

interface AdminAuthGateProps {
  children: ReactNode;
  onLogout?: () => void;
}

export function AdminAuthGate({ children }: AdminAuthGateProps) {
  const [authenticated, setAuthenticated] = useState(false);
  const [checking, setChecking] = useState(true);
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const { theme, toggleTheme } = useTheme();

  // Check if we already have a valid token (e.g. from same SPA session)
  useEffect(() => {
    const token = getAdminToken();
    if (!token) {
      setChecking(false);
      return;
    }
    fetch(
      ("__PORT_5000__".startsWith("__") ? "" : "__PORT_5000__") + "/api/auth/check",
      { headers: { Authorization: `Bearer ${token}` } }
    )
      .then((res) => {
        if (res.ok) setAuthenticated(true);
        else setAdminToken(null);
      })
      .catch(() => setAdminToken(null))
      .finally(() => setChecking(false));
  }, []);

  const handleLogin = useCallback(
    async (e: React.FormEvent) => {
      e.preventDefault();
      setError("");
      setLoading(true);
      try {
        const res = await fetch(
          ("__PORT_5000__".startsWith("__") ? "" : "__PORT_5000__") + "/api/auth/login",
          {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ password }),
          }
        );
        if (!res.ok) {
          setError("Incorrect password");
          setLoading(false);
          return;
        }
        const data = await res.json();
        setAdminToken(data.token);
        setAuthenticated(true);
      } catch {
        setError("Connection error. Try again.");
      } finally {
        setLoading(false);
      }
    },
    [password]
  );

  const handleLogout = useCallback(async () => {
    try {
      await apiRequest("POST", "/api/auth/logout");
    } catch {
      // Ignore — we clear locally regardless
    }
    setAdminToken(null);
    setAuthenticated(false);
    setPassword("");
  }, []);

  if (checking) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <div className="animate-pulse text-muted-foreground">Checking authentication...</div>
      </div>
    );
  }

  if (!authenticated) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background p-4">
        <div className="absolute top-4 right-4">
          <Button
            variant="ghost"
            size="icon"
            onClick={toggleTheme}
            data-testid="button-toggle-theme-login"
          >
            {theme === "dark" ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
          </Button>
        </div>
        <Card className="w-full max-w-sm p-8 space-y-6">
          <div className="flex flex-col items-center gap-3">
            <div className="h-12 w-12 rounded-full bg-primary/10 flex items-center justify-center">
              <Lock className="h-6 w-6 text-primary" />
            </div>
            <div className="text-center">
              <h1 className="text-lg font-semibold">Admin Dashboard</h1>
              <p className="text-sm text-muted-foreground mt-1">
                Enter your admin password to continue
              </p>
            </div>
          </div>
          <form onSubmit={handleLogin} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="admin-password">Password</Label>
              <Input
                id="admin-password"
                type="password"
                value={password}
                onChange={(e) => {
                  setPassword(e.target.value);
                  setError("");
                }}
                placeholder="Enter admin password"
                autoFocus
                data-testid="input-admin-password"
              />
            </div>
            {error && (
              <div className="flex items-center gap-2 text-sm text-destructive">
                <AlertCircle className="h-4 w-4 shrink-0" />
                {error}
              </div>
            )}
            <Button
              type="submit"
              className="w-full"
              disabled={loading || !password}
              data-testid="button-admin-login"
            >
              {loading ? "Signing in..." : "Sign In"}
            </Button>
          </form>
          <p className="text-xs text-center text-muted-foreground">
            Staff schedule view is available without login at{" "}
            <a href="#/view" className="underline text-primary">
              /#/view
            </a>
          </p>
        </Card>
      </div>
    );
  }

  // Authenticated — render admin page with logout button injected
  return (
    <AdminAuthContext.Provider value={{ onLogout: handleLogout }}>
      {children}
    </AdminAuthContext.Provider>
  );
}

// Context so the admin page can access logout
import { createContext, useContext } from "react";

interface AdminAuthContextType {
  onLogout: () => void;
}

const AdminAuthContext = createContext<AdminAuthContextType>({
  onLogout: () => {},
});

export function useAdminAuth() {
  return useContext(AdminAuthContext);
}
