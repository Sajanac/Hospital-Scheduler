import { useState, useMemo } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { queryClient, apiRequest } from "@/lib/queryClient";
import type { Staff, Rotation, Shift } from "@shared/schema";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { useToast } from "@/hooks/use-toast";
import { useTheme } from "@/components/ThemeProvider";
import { PerplexityAttribution } from "@/components/PerplexityAttribution";
import {
  ChevronLeft, ChevronRight, Plus, Trash2, Edit, Moon, Sun, Eye,
  UserPlus, X, GripVertical, Calendar as CalIcon, LogOut
} from "lucide-react";
import { format, addDays, startOfWeek, endOfWeek, eachDayOfInterval, addWeeks, subWeeks, isSameDay, parseISO } from "date-fns";
import { Link } from "wouter";
import { useAdminAuth } from "@/components/AdminAuthGate";

function getDateStr(d: Date): string {
  return format(d, "yyyy-MM-dd");
}

function getDayLabel(d: Date): string {
  return format(d, "EEE M/d");
}

export default function AdminPage() {
  const { theme, toggleTheme } = useTheme();
  const { toast } = useToast();
  const { onLogout } = useAdminAuth();
  const [currentWeekStart, setCurrentWeekStart] = useState(() => startOfWeek(new Date(), { weekStartsOn: 1 }));
  const [dragStaff, setDragStaff] = useState<Staff | null>(null);
  const [showAddStaff, setShowAddStaff] = useState(false);
  const [showAddRotation, setShowAddRotation] = useState(false);
  const [editingShift, setEditingShift] = useState<Shift | null>(null);
  const [newStaffName, setNewStaffName] = useState("");
  const [newStaffType, setNewStaffType] = useState("7on7off");
  const [newRotName, setNewRotName] = useState("");
  const [newRotShort, setNewRotShort] = useState("");

  const weekEnd = endOfWeek(currentWeekStart, { weekStartsOn: 1 });
  const days = eachDayOfInterval({ start: currentWeekStart, end: weekEnd });
  const startDate = getDateStr(currentWeekStart);
  const endDate = getDateStr(weekEnd);

  const { data: staffList = [] } = useQuery<Staff[]>({
    queryKey: ["/api/staff"],
  });

  const { data: rotations = [] } = useQuery<Rotation[]>({
    queryKey: ["/api/rotations"],
  });

  const { data: shifts = [] } = useQuery<Shift[]>({
    queryKey: ["/api/shifts", startDate, endDate],
    queryFn: async () => {
      const res = await apiRequest("GET", `/api/shifts?startDate=${startDate}&endDate=${endDate}`);
      return res.json();
    },
  });

  const createShift = useMutation({
    mutationFn: async (data: { staffId: number; rotationId: number; date: string; isExtra: boolean }) => {
      const res = await apiRequest("POST", "/api/shifts", data);
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/shifts"] });
    },
  });

  const deleteShift = useMutation({
    mutationFn: async (id: number) => {
      await apiRequest("DELETE", `/api/shifts/${id}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/shifts"] });
    },
  });

  const updateShift = useMutation({
    mutationFn: async ({ id, ...data }: { id: number; isExtra?: boolean; staffId?: number; rotationId?: number }) => {
      const res = await apiRequest("PATCH", `/api/shifts/${id}`, data);
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/shifts"] });
      setEditingShift(null);
    },
  });

  const createStaffMut = useMutation({
    mutationFn: async (data: { name: string; defaultShiftType: string }) => {
      const res = await apiRequest("POST", "/api/staff", data);
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/staff"] });
      setShowAddStaff(false);
      setNewStaffName("");
      toast({ title: "Staff member added" });
    },
  });

  const deleteStaffMut = useMutation({
    mutationFn: async (id: number) => {
      await apiRequest("DELETE", `/api/staff/${id}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/staff"] });
      queryClient.invalidateQueries({ queryKey: ["/api/shifts"] });
      toast({ title: "Staff member removed" });
    },
  });

  const createRotationMut = useMutation({
    mutationFn: async (data: { name: string; shortName: string; sortOrder: number }) => {
      const res = await apiRequest("POST", "/api/rotations", data);
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/rotations"] });
      setShowAddRotation(false);
      setNewRotName("");
      setNewRotShort("");
      toast({ title: "Rotation added" });
    },
  });

  const deleteRotationMut = useMutation({
    mutationFn: async (id: number) => {
      await apiRequest("DELETE", `/api/rotations/${id}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/rotations"] });
      queryClient.invalidateQueries({ queryKey: ["/api/shifts"] });
      toast({ title: "Rotation removed" });
    },
  });

  // Build a lookup map: rotationId -> date -> shift
  const shiftMap = useMemo(() => {
    const map = new Map<string, Shift>();
    shifts.forEach((s) => {
      map.set(`${s.rotationId}_${s.date}`, s);
    });
    return map;
  }, [shifts]);

  const staffById = useMemo(() => {
    const m = new Map<string, Staff>();
    staffList.forEach((s) => m.set(s.id, s));
    return m;
  }, [staffList]);

  const handleDrop = (rotationId: number, date: string) => {
    if (!dragStaff) return;
    // Check if cell already has a shift
    const existing = shiftMap.get(`${rotationId}_${date}`);
    if (existing) {
      // Replace assignment
      updateShift.mutate({ id: existing.id, staffId: dragStaff.id });
    } else {
      createShift.mutate({ staffId: dragStaff.id, rotationId, date, isExtra: false });
    }
    setDragStaff(null);
  };

  const shiftTypeLabel = (t: string) => {
    switch (t) {
      case "7on7off": return "7-on/7-off";
      case "mf": return "M-F";
      case "nocturnist": return "Nocturnist";
      default: return t;
    }
  };

  return (
    <div className="min-h-screen bg-background flex flex-col">
      {/* Header */}
      <header className="border-b bg-card px-4 py-3 flex items-center justify-between sticky top-0 z-50">
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 rounded-lg bg-primary flex items-center justify-center">
            <CalIcon className="w-4 h-4 text-primary-foreground" />
          </div>
          <div>
            <h1 className="text-base font-semibold leading-tight" data-testid="text-app-title">Hospitalist Scheduler</h1>
            <p className="text-xs text-muted-foreground">Admin Dashboard</p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <Link href="/view">
            <Button variant="outline" size="sm" data-testid="link-staff-view">
              <Eye className="w-3.5 h-3.5 mr-1.5" />
              Staff View
            </Button>
          </Link>
          <Button variant="ghost" size="icon" onClick={toggleTheme} data-testid="button-toggle-theme" className="h-8 w-8">
            {theme === "dark" ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
          </Button>
          <Button variant="ghost" size="sm" onClick={onLogout} data-testid="button-admin-logout" className="text-muted-foreground hover:text-destructive">
            <LogOut className="w-3.5 h-3.5 mr-1.5" />
            Logout
          </Button>
        </div>
      </header>

      <div className="flex flex-1 overflow-hidden">
        {/* Sidebar — Staff Roster */}
        <aside className="w-56 border-r bg-sidebar p-3 flex flex-col overflow-y-auto shrink-0">
          <div className="flex items-center justify-between mb-3">
            <h2 className="text-sm font-semibold">Staff Roster</h2>
            <Button variant="ghost" size="icon" className="h-6 w-6" onClick={() => setShowAddStaff(true)} data-testid="button-add-staff">
              <UserPlus className="w-3.5 h-3.5" />
            </Button>
          </div>

          <div className="space-y-1">
            {staffList.map((s) => (
              <div
                key={s.id}
                draggable
                onDragStart={() => setDragStaff(s)}
                onDragEnd={() => setDragStaff(null)}
                className="group flex items-center gap-2 px-2 py-1.5 rounded-md cursor-grab active:cursor-grabbing hover:bg-sidebar-accent transition-colors"
                data-testid={`staff-card-${s.id}`}
              >
                <GripVertical className="w-3 h-3 text-muted-foreground opacity-0 group-hover:opacity-100 transition-opacity shrink-0" />
                <div
                  className="w-2.5 h-2.5 rounded-full shrink-0"
                  style={{ backgroundColor: s.color }}
                />
                <div className="flex-1 min-w-0">
                  <p className="text-xs font-medium truncate">{s.name}</p>
                  <p className="text-[10px] text-muted-foreground">{shiftTypeLabel(s.defaultShiftType)}</p>
                </div>
                <Button
                  variant="ghost"
                  size="icon"
                  className="h-5 w-5 opacity-0 group-hover:opacity-100 transition-opacity shrink-0"
                  onClick={() => deleteStaffMut.mutate(s.id)}
                  data-testid={`button-delete-staff-${s.id}`}
                >
                  <X className="w-3 h-3" />
                </Button>
              </div>
            ))}
          </div>

          <div className="mt-4 pt-3 border-t">
            <div className="flex items-center justify-between mb-2">
              <h2 className="text-sm font-semibold">Rotations</h2>
              <Button variant="ghost" size="icon" className="h-6 w-6" onClick={() => setShowAddRotation(true)} data-testid="button-add-rotation">
                <Plus className="w-3.5 h-3.5" />
              </Button>
            </div>
            <div className="space-y-1">
              {rotations.map((r) => (
                <div key={r.id} className="group flex items-center gap-2 px-2 py-1 rounded-md">
                  <Badge variant="outline" className="text-[10px] font-mono px-1.5 py-0">{r.shortName}</Badge>
                  <span className="text-xs truncate flex-1">{r.name}</span>
                  <Button
                    variant="ghost"
                    size="icon"
                    className="h-5 w-5 opacity-0 group-hover:opacity-100 transition-opacity shrink-0"
                    onClick={() => deleteRotationMut.mutate(r.id)}
                    data-testid={`button-delete-rotation-${r.id}`}
                  >
                    <X className="w-3 h-3" />
                  </Button>
                </div>
              ))}
            </div>
          </div>
        </aside>

        {/* Main Calendar Grid */}
        <main className="flex-1 overflow-auto p-4">
          {/* Week Navigation */}
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-2">
              <Button variant="outline" size="icon" className="h-8 w-8" onClick={() => setCurrentWeekStart((w) => subWeeks(w, 1))} data-testid="button-prev-week">
                <ChevronLeft className="w-4 h-4" />
              </Button>
              <h2 className="text-sm font-semibold min-w-[200px] text-center" data-testid="text-week-range">
                {format(currentWeekStart, "MMM d")} – {format(weekEnd, "MMM d, yyyy")}
              </h2>
              <Button variant="outline" size="icon" className="h-8 w-8" onClick={() => setCurrentWeekStart((w) => addWeeks(w, 1))} data-testid="button-next-week">
                <ChevronRight className="w-4 h-4" />
              </Button>
            </div>
            <Button
              variant="outline"
              size="sm"
              onClick={() => setCurrentWeekStart(startOfWeek(new Date(), { weekStartsOn: 1 }))}
              data-testid="button-today"
            >
              Today
            </Button>
          </div>

          {/* Grid */}
          <div className="border rounded-lg overflow-hidden bg-card">
            <div className="overflow-x-auto">
              <table className="w-full min-w-[700px]">
                <thead>
                  <tr className="bg-muted/50">
                    <th className="text-left text-xs font-medium text-muted-foreground px-3 py-2 w-28 border-r sticky left-0 bg-muted/50 z-10">
                      Rotation
                    </th>
                    {days.map((d) => {
                      const isToday = isSameDay(d, new Date());
                      const isWeekend = d.getDay() === 0 || d.getDay() === 6;
                      return (
                        <th
                          key={getDateStr(d)}
                          className={`text-center text-xs font-medium px-2 py-2 border-r last:border-r-0 min-w-[90px] ${
                            isToday ? "bg-primary/10 text-primary" : isWeekend ? "bg-muted/30 text-muted-foreground" : "text-muted-foreground"
                          }`}
                        >
                          {getDayLabel(d)}
                        </th>
                      );
                    })}
                  </tr>
                </thead>
                <tbody>
                  {rotations.map((rotation) => (
                    <tr key={rotation.id} className="border-t hover:bg-muted/20 transition-colors">
                      <td className="text-xs font-medium px-3 py-1.5 border-r sticky left-0 bg-card z-10">
                        <div className="flex items-center gap-1.5">
                          <Badge variant="outline" className="text-[10px] font-mono px-1 py-0">{rotation.shortName}</Badge>
                          <span className="truncate hidden sm:inline">{rotation.name}</span>
                        </div>
                      </td>
                      {days.map((d) => {
                        const dateStr = getDateStr(d);
                        const shift = shiftMap.get(`${rotation.id}_${dateStr}`);
                        const staffMember = shift ? staffById.get(shift.staffId) : null;
                        const isToday = isSameDay(d, new Date());
                        const isWeekend = d.getDay() === 0 || d.getDay() === 6;

                        return (
                          <td
                            key={dateStr}
                            className={`px-1 py-1 border-r last:border-r-0 min-w-[90px] transition-colors ${
                              dragStaff ? "bg-primary/5 hover:bg-primary/15 cursor-pointer" : ""
                            } ${isToday ? "bg-primary/5" : isWeekend ? "bg-muted/15" : ""}`}
                            onDragOver={(e) => e.preventDefault()}
                            onDrop={() => handleDrop(rotation.id, dateStr)}
                            data-testid={`cell-${rotation.shortName}-${dateStr}`}
                          >
                            {shift && staffMember ? (
                              <div
                                className="group relative rounded px-1.5 py-1 text-[11px] font-medium cursor-pointer transition-all hover:shadow-sm"
                                style={{
                                  backgroundColor: staffMember.color + "18",
                                  borderLeft: `3px solid ${staffMember.color}`,
                                  ...(shift.isExtra ? { borderRight: `2px solid #D19900` } : {}),
                                }}
                                onClick={() => setEditingShift(shift)}
                                data-testid={`shift-${shift.id}`}
                              >
                                <div className="flex items-center gap-1">
                                  <span className="truncate">{staffMember.name.replace("Dr. ", "")}</span>
                                  {shift.isExtra && (
                                    <span className="shrink-0 text-[9px] font-bold text-amber-600 dark:text-amber-400 bg-amber-100 dark:bg-amber-900/30 rounded px-1">
                                      +
                                    </span>
                                  )}
                                </div>
                                <Button
                                  variant="ghost"
                                  size="icon"
                                  className="absolute -top-1 -right-1 h-4 w-4 opacity-0 group-hover:opacity-100 bg-destructive text-destructive-foreground rounded-full"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    deleteShift.mutate(shift.id);
                                  }}
                                  data-testid={`button-delete-shift-${shift.id}`}
                                >
                                  <X className="w-2.5 h-2.5" />
                                </Button>
                              </div>
                            ) : (
                              <div className={`h-7 rounded border border-dashed border-transparent ${
                                dragStaff ? "border-primary/30" : ""
                              }`} />
                            )}
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <p className="text-[10px] text-muted-foreground mt-3 text-center">
            Drag a staff member from the sidebar and drop onto a cell to assign. Click any shift to edit.
          </p>
        </main>
      </div>

      {/* Add Staff Dialog */}
      <Dialog open={showAddStaff} onOpenChange={setShowAddStaff}>
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle>Add Staff Member</DialogTitle>
          </DialogHeader>
          <div className="space-y-3">
            <div>
              <Label className="text-xs">Name</Label>
              <Input
                placeholder="Dr. Last Name"
                value={newStaffName}
                onChange={(e) => setNewStaffName(e.target.value)}
                data-testid="input-staff-name"
              />
            </div>
            <div>
              <Label className="text-xs">Shift Type</Label>
              <Select value={newStaffType} onValueChange={setNewStaffType}>
                <SelectTrigger data-testid="select-staff-type">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="7on7off">7-on / 7-off</SelectItem>
                  <SelectItem value="mf">Monday–Friday</SelectItem>
                  <SelectItem value="nocturnist">Nocturnist</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
          <DialogFooter>
            <Button
              onClick={() => createStaffMut.mutate({ name: newStaffName, defaultShiftType: newStaffType })}
              disabled={!newStaffName.trim()}
              data-testid="button-save-staff"
            >
              Add
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Add Rotation Dialog */}
      <Dialog open={showAddRotation} onOpenChange={setShowAddRotation}>
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle>Add Rotation</DialogTitle>
          </DialogHeader>
          <div className="space-y-3">
            <div>
              <Label className="text-xs">Name</Label>
              <Input
                placeholder="8:100 Team F"
                value={newRotName}
                onChange={(e) => setNewRotName(e.target.value)}
                data-testid="input-rotation-name"
              />
            </div>
            <div>
              <Label className="text-xs">Short Name</Label>
              <Input
                placeholder="8F"
                value={newRotShort}
                onChange={(e) => setNewRotShort(e.target.value)}
                data-testid="input-rotation-short"
              />
            </div>
          </div>
          <DialogFooter>
            <Button
              onClick={() =>
                createRotationMut.mutate({
                  name: newRotName,
                  shortName: newRotShort,
                  sortOrder: rotations.length + 1,
                })
              }
              disabled={!newRotName.trim() || !newRotShort.trim()}
              data-testid="button-save-rotation"
            >
              Add
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Edit Shift Dialog */}
      <Dialog open={!!editingShift} onOpenChange={(open) => !open && setEditingShift(null)}>
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle>Edit Shift</DialogTitle>
          </DialogHeader>
          {editingShift && (
            <div className="space-y-3">
              <div>
                <Label className="text-xs">Staff</Label>
                <Select
                  value={String(editingShift.staffId)}
                  onValueChange={(v) => setEditingShift({ ...editingShift, staffId: Number(v) })}
                >
                  <SelectTrigger data-testid="select-edit-staff">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {staffList.map((s) => (
                      <SelectItem key={s.id} value={String(s.id)}>{s.name}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label className="text-xs">Rotation</Label>
                <Select
                  value={String(editingShift.rotationId)}
                  onValueChange={(v) => setEditingShift({ ...editingShift, rotationId: Number(v) })}
                >
                  <SelectTrigger data-testid="select-edit-rotation">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {rotations.map((r) => (
                      <SelectItem key={r.id} value={String(r.id)}>{r.name}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="flex items-center gap-2">
                <Switch
                  checked={editingShift.isExtra}
                  onCheckedChange={(v) => setEditingShift({ ...editingShift, isExtra: v })}
                  data-testid="switch-extra-shift"
                />
                <Label className="text-xs">Extra Shift</Label>
                {editingShift.isExtra && (
                  <Badge className="bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-400 text-[10px]">
                    + Extra
                  </Badge>
                )}
              </div>
            </div>
          )}
          <DialogFooter className="gap-2">
            <Button
              variant="destructive"
              size="sm"
              onClick={() => {
                if (editingShift) {
                  deleteShift.mutate(editingShift.id);
                  setEditingShift(null);
                }
              }}
              data-testid="button-delete-editing-shift"
            >
              <Trash2 className="w-3.5 h-3.5 mr-1" />
              Delete
            </Button>
            <Button
              size="sm"
              onClick={() => {
                if (editingShift) {
                  updateShift.mutate({
                    id: editingShift.id,
                    staffId: editingShift.staffId,
                    rotationId: editingShift.rotationId,
                    isExtra: editingShift.isExtra,
                  });
                }
              }}
              data-testid="button-save-shift"
            >
              Save
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <footer className="border-t py-2 px-4 text-center">
        <PerplexityAttribution />
      </footer>
    </div>
  );
}
