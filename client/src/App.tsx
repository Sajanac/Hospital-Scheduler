import { Switch, Route, Router } from "wouter";
import { useHashLocation } from "wouter/use-hash-location";
import { queryClient } from "./lib/queryClient";
import { QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import NotFound from "@/pages/not-found";
import AdminPage from "@/pages/admin";
import StaffViewPage from "@/pages/staff-view";
import { ThemeProvider } from "@/components/ThemeProvider";
import { AdminAuthGate } from "@/components/AdminAuthGate";

function ProtectedAdminPage() {
  return (
    <AdminAuthGate>
      <AdminPage />
    </AdminAuthGate>
  );
}

function AppRouter() {
  return (
    <Switch>
      <Route path="/" component={ProtectedAdminPage} />
      <Route path="/view" component={StaffViewPage} />
      <Route component={NotFound} />
    </Switch>
  );
}

function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <ThemeProvider>
        <TooltipProvider>
          <Toaster />
          <Router hook={useHashLocation}>
            <AppRouter />
          </Router>
        </TooltipProvider>
      </ThemeProvider>
    </QueryClientProvider>
  );
}

export default App;
