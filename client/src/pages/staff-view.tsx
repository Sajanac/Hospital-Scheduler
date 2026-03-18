import { useState, useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { apiRequest } from "@/lib/queryClient";
import type { Staff, Rotation, Shift } from "@shared/schema";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useTheme } from "@/components/ThemeProvider";
import { PerplexityAttribution } from "@/components/PerplexityAttribution";
import {
  ChevronLeft, ChevronRight, Moon, Sun, Download, Calendar as CalIcon,
  Settings, ArrowLeft
} from "lucide-react";
import {
  format, addDays, startOfWeek, endOfWeek, startOfMonth, endOfMonth,
  eachDayOfInterval, addWeeks, subWeeks, addMonths, subMonths,
  isSameDay, isSameMonth, parseISO, getDay
} from "date-fns";
import { Link } from "wouter";

type ViewMode = "day" | "week" | "month";

function getDateStr(d: Date): string {
  return format(d, "yyyy-MM-dd");
}

function generateICS(shifts: Shift[], staffById: Map<string, Staff>, rotById: Map<string, Rotation>, staffName: string): string {
  const lines = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//HospitalistScheduler//EN",
    `X-WR-CALNAME:${staffName} Schedule`,
  ];

  shifts.forEach((s) => {
    const rot = rotById.get(s.rotationId);
    const rotName = rot ? rot.name : "Shift";
    const d = parseISO(s.date);
    const dateStr = format(d, "yyyyMMdd");
    const nextDay = format(addDays(d, 1), "yyyyMMdd");

    lines.push("BEGIN:VEVENT");
    lines.push(`DTSTART;VALUE=DATE:${dateStr}`);
    lines.push(`DTEND;VALUE=DATE:${nextDay}`);
    lines.push(`SUMMARY:${rotName}${s.isExtra ? " (Extra)" : ""}`);
    lines.push(`DESCRIPTION:${staffName} - ${rotName}${s.isExtra ? " [Extra Shift]" : ""}`);
    lines.push(`UID:${s.id}@hospitalist-scheduler`);
    lines.push("END:VEVENT");
  });

  lines.push("END:VCALENDAR");
  return lines.join("\r\n");
}

function downloadICS(content: string, filename: string) {
  const blob = new Blob([content], { type: "text/calendar;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export default function StaffViewPage() {
  const { theme, toggleTheme } = useTheme();
  const [viewMode, setViewMode] = useState<ViewMode>("week");
  const [currentDate, setCurrentDate] = useState(new Date());
  const [selectedStaff, setSelectedStaff] = useState<string>("all");

  // Compute date range based on view mode
  const { rangeStart, rangeEnd, displayDays } = useMemo(() => {
    let start: Date, end: Date;
    if (viewMode === "day") {
      start = currentDate;
      end = currentDate;
    } else if (viewMode === "week") {
      start = startOfWeek(currentDate, { weekStartsOn: 1 });
      end = endOfWeek(currentDate, { weekStartsOn: 1 });
    } else {
      start = startOfMonth(currentDate);
      end = endOfMonth(currentDate);
    }
    const days = eachDayOfInterval({ start, end });
    return { rangeStart: start, rangeEnd: end, displayDays: days };
  }, [viewMode, currentDate]);

  const startDate = getDateStr(rangeStart);
  const endDate = getDateStr(rangeEnd);

  const { data: staffList = [] } = useQuery<Staff[]>({ queryKey: ["/api/staff"] });
  const { data: rotations = [] } = useQuery<Rotation[]>({ queryKey: ["/api/rotations"] });
  const { data: shifts = [] } = useQuery<Shift[]>({
    queryKey: ["/api/shifts", startDate, endDate],
    queryFn: async () => {
      const res = await apiRequest("GET", `/api/shifts?startDate=${startDate}&endDate=${endDate}`);
      return res.json();
    },
  });

  const staffById = useMemo(() => {
    const m = new Map<string, Staff>();
    staffList.forEach((s) => m.set(s.id, s));
    return m;
  }, [staffList]);

  const rotById = useMemo(() => {
    const m = new Map<string, Rotation>();
    rotations.forEach((r) => m.set(r.id, r));
    return m;
  }, [rotations]);

  // Filter shifts by selected staff
  const filteredShifts = useMemo(() => {
    if (selectedStaff === "all") return shifts;
    return shifts.filter((s) => s.staffId === Number(selectedStaff));
  }, [shifts, selectedStaff]);

  // Group shifts by date
  const shiftsByDate = useMemo(() => {
    const map = new Map<string, Shift[]>();
    filteredShifts.forEach((s) => {
      const arr = map.get(s.date) || [];
      arr.push(s);
      map.set(s.date, arr);
    });
    return map;
  }, [filteredShifts]);

  const navigate = (direction: -1 | 1) => {
    if (viewMode === "day") setCurrentDate((d) => addDays(d, direction));
    else if (viewMode === "week") setCurrentDate((d) => (direction === 1 ? addWeeks(d, 1) : subWeeks(d, 1)));
    else setCurrentDate((d) => (direction === 1 ? addMonths(d, 1) : subMonths(d, 1)));
  };

  const headerLabel = () => {
    if (viewMode === "day") return format(currentDate, "EEEE, MMMM d, yyyy");
    if (viewMode === "week") return `${format(rangeStart, "MMM d")} – ${format(rangeEnd, "MMM d, yyyy")}`;
    return format(currentDate, "MMMM yyyy");
  };

  const handleExportICS = () => {
    const staff = selectedStaff !== "all" ? staffById.get(Number(selectedStaff)) : null;
    const name = staff ? staff.name : "All Staff";

    // For export, get a wider date range (current month)
    const icsContent = generateICS(filteredShifts, staffById, rotById, name);
    downloadICS(icsContent, `schedule-${name.replace(/\s+/g, "-").toLowerCase()}.ics`);
  };

  const selectedStaffMember = selectedStaff !== "all" ? staffById.get(Number(selectedStaff)) : null;

  return (
    <div className="min-h-screen bg-background flex flex-col">
      {/* Header */}
      <header className="border-b bg-card px-4 py-3 sticky top-0 z-50">
        <div className="max-w-5xl mx-auto flex items-center justify-between">
          <div className="flex items-center gap-3">
            <Link href="/">
              <Button variant="ghost" size="icon" className="h-8 w-8" data-testid="link-admin">
                <ArrowLeft className="w-4 h-4" />
              </Button>
            </Link>
            <div className="w-8 h-8 rounded-lg bg-primary flex items-center justify-center">
              <CalIcon className="w-4 h-4 text-primary-foreground" />
            </div>
            <div>
              <h1 className="text-base font-semibold leading-tight" data-testid="text-staff-title">Hospitalist Schedule</h1>
              <p className="text-xs text-muted-foreground">Team Calendar</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <Button variant="ghost" size="icon" onClick={toggleTheme} className="h-8 w-8" data-testid="button-theme-toggle">
              {theme === "dark" ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </Button>
          </div>
        </div>
      </header>

      {/* Controls */}
      <div className="border-b bg-card/50 px-4 py-3">
        <div className="max-w-5xl mx-auto flex flex-col sm:flex-row items-start sm:items-center gap-3">
          {/* My Schedule Filter */}
          <div className="flex items-center gap-2 flex-1">
            <label className="text-xs font-medium text-muted-foreground whitespace-nowrap">My Schedule:</label>
            <Select value={selectedStaff} onValueChange={setSelectedStaff}>
              <SelectTrigger className="w-48 h-8 text-xs" data-testid="select-my-schedule">
                <SelectValue placeholder="All Staff" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Staff</SelectItem>
                {staffList.map((s) => (
                  <SelectItem key={s.id} value={String(s.id)}>{s.name}</SelectItem>
                ))}
              </SelectContent>
            </Select>
            {selectedStaff !== "all" && (
              <Button variant="outline" size="sm" className="h-8 text-xs" onClick={handleExportICS} data-testid="button-export-ics">
                <Download className="w-3.5 h-3.5 mr-1" />
                Add to Calendar
              </Button>
            )}
          </div>

          {/* View Mode Toggle */}
          <Tabs value={viewMode} onValueChange={(v) => setViewMode(v as ViewMode)} className="shrink-0">
            <TabsList className="h-8">
              <TabsTrigger value="day" className="text-xs px-3 h-6" data-testid="tab-day">Day</TabsTrigger>
              <TabsTrigger value="week" className="text-xs px-3 h-6" data-testid="tab-week">Week</TabsTrigger>
              <TabsTrigger value="month" className="text-xs px-3 h-6" data-testid="tab-month">Month</TabsTrigger>
            </TabsList>
          </Tabs>
        </div>
      </div>

      {/* Navigation */}
      <div className="px-4 py-3">
        <div className="max-w-5xl mx-auto flex items-center justify-between">
          <Button variant="outline" size="icon" className="h-8 w-8" onClick={() => navigate(-1)} data-testid="button-nav-prev">
            <ChevronLeft className="w-4 h-4" />
          </Button>
          <h2 className="text-sm font-semibold" data-testid="text-date-range">{headerLabel()}</h2>
          <Button variant="outline" size="icon" className="h-8 w-8" onClick={() => navigate(1)} data-testid="button-nav-next">
            <ChevronRight className="w-4 h-4" />
          </Button>
        </div>
      </div>

      {/* Calendar Content */}
      <main className="flex-1 px-4 pb-6">
        <div className="max-w-5xl mx-auto">
          {viewMode === "month" ? (
            <MonthView
              days={displayDays}
              currentDate={currentDate}
              shiftsByDate={shiftsByDate}
              staffById={staffById}
              rotById={rotById}
              selectedStaff={selectedStaff}
            />
          ) : viewMode === "week" ? (
            <WeekView
              days={displayDays}
              shiftsByDate={shiftsByDate}
              staffById={staffById}
              rotById={rotById}
              rotations={rotations}
              selectedStaff={selectedStaff}
            />
          ) : (
            <DayView
              date={currentDate}
              shifts={shiftsByDate.get(getDateStr(currentDate)) || []}
              staffById={staffById}
              rotById={rotById}
              rotations={rotations}
            />
          )}
        </div>
      </main>

      <footer className="border-t py-2 px-4 text-center">
        <PerplexityAttribution />
      </footer>
    </div>
  );
}

// ── Day View ──
function DayView({
  date, shifts, staffById, rotById, rotations,
}: {
  date: Date;
  shifts: Shift[];
  staffById: Map<string, Staff>;
  rotById: Map<string, Rotation>;
  rotations: Rotation[];
}) {
  // Group shifts by rotation
  const shiftByRotation = new Map<string, Shift>();
  shifts.forEach((s) => shiftByRotation.set(s.rotationId, s));

  return (
    <div className="space-y-2">
      {rotations.map((rot) => {
        const shift = shiftByRotation.get(rot.id);
        const staff = shift ? staffById.get(shift.staffId) : null;

        return (
          <Card key={rot.id} className="p-3 flex items-center gap-3">
            <Badge variant="outline" className="text-xs font-mono px-2 py-0.5 shrink-0 min-w-[36px] text-center">
              {rot.shortName}
            </Badge>
            <div className="flex-1 min-w-0">
              <p className="text-sm font-medium">{rot.name}</p>
            </div>
            {staff ? (
              <div className="flex items-center gap-2">
                <div className="w-2.5 h-2.5 rounded-full shrink-0" style={{ backgroundColor: staff.color }} />
                <span className="text-sm font-medium">{staff.name}</span>
                {shift?.isExtra && (
                  <Badge className="bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-400 text-[10px]">
                    Extra
                  </Badge>
                )}
              </div>
            ) : (
              <span className="text-xs text-muted-foreground italic">Unassigned</span>
            )}
          </Card>
        );
      })}
    </div>
  );
}

// ── Week View ──
function WeekView({
  days, shiftsByDate, staffById, rotById, rotations, selectedStaff,
}: {
  days: Date[];
  shiftsByDate: Map<string, Shift[]>;
  staffById: Map<string, Staff>;
  rotById: Map<string, Rotation>;
  rotations: Rotation[];
  selectedStaff: string;
}) {
  return (
    <div className="border rounded-lg overflow-hidden bg-card">
      <div className="overflow-x-auto">
        <table className="w-full min-w-[600px]">
          <thead>
            <tr className="bg-muted/50">
              <th className="text-left text-xs font-medium text-muted-foreground px-3 py-2 w-28 border-r">Rotation</th>
              {days.map((d) => {
                const isToday = isSameDay(d, new Date());
                const isWeekend = d.getDay() === 0 || d.getDay() === 6;
                return (
                  <th
                    key={getDateStr(d)}
                    className={`text-center text-xs font-medium px-2 py-2 border-r last:border-r-0 min-w-[80px] ${
                      isToday ? "bg-primary/10 text-primary" : isWeekend ? "bg-muted/30 text-muted-foreground" : "text-muted-foreground"
                    }`}
                  >
                    <div>{format(d, "EEE")}</div>
                    <div className={`text-[10px] ${isToday ? "font-bold" : ""}`}>{format(d, "M/d")}</div>
                  </th>
                );
              })}
            </tr>
          </thead>
          <tbody>
            {rotations.map((rot) => (
              <tr key={rot.id} className="border-t">
                <td className="text-xs font-medium px-3 py-1.5 border-r bg-card">
                  <Badge variant="outline" className="text-[10px] font-mono px-1 py-0">{rot.shortName}</Badge>
                </td>
                {days.map((d) => {
                  const dateStr = getDateStr(d);
                  const dayShifts = shiftsByDate.get(dateStr) || [];
                  const shift = dayShifts.find((s) => s.rotationId === rot.id);
                  const staff = shift ? staffById.get(shift.staffId) : null;
                  const isToday = isSameDay(d, new Date());
                  const isWeekend = d.getDay() === 0 || d.getDay() === 6;

                  return (
                    <td
                      key={dateStr}
                      className={`px-1 py-1 border-r last:border-r-0 text-center ${
                        isToday ? "bg-primary/5" : isWeekend ? "bg-muted/15" : ""
                      }`}
                    >
                      {staff ? (
                        <div
                          className="rounded px-1 py-0.5 text-[10px] font-medium"
                          style={{
                            backgroundColor: staff.color + "18",
                            borderLeft: `2px solid ${staff.color}`,
                          }}
                        >
                          <span className="truncate block">{staff.name.replace("Dr. ", "")}</span>
                          {shift?.isExtra && (
                            <span className="text-[9px] text-amber-600 dark:text-amber-400 font-bold">+</span>
                          )}
                        </div>
                      ) : (
                        <div className="h-5" />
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
  );
}

// ── Month View ──
function MonthView({
  days, currentDate, shiftsByDate, staffById, rotById, selectedStaff,
}: {
  days: Date[];
  currentDate: Date;
  shiftsByDate: Map<string, Shift[]>;
  staffById: Map<string, Staff>;
  rotById: Map<string, Rotation>;
  selectedStaff: string;
}) {
  // Build 6-week grid
  const monthStart = startOfMonth(currentDate);
  const calStart = startOfWeek(monthStart, { weekStartsOn: 1 });
  const calEnd = endOfWeek(endOfMonth(currentDate), { weekStartsOn: 1 });
  const calDays = eachDayOfInterval({ start: calStart, end: calEnd });

  const weeks: Date[][] = [];
  for (let i = 0; i < calDays.length; i += 7) {
    weeks.push(calDays.slice(i, i + 7));
  }

  const dayNames = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

  return (
    <div className="border rounded-lg overflow-hidden bg-card">
      <div className="grid grid-cols-7 bg-muted/50">
        {dayNames.map((d) => (
          <div key={d} className="text-center text-xs font-medium text-muted-foreground py-2 border-r last:border-r-0">
            {d}
          </div>
        ))}
      </div>
      {weeks.map((week, wi) => (
        <div key={wi} className="grid grid-cols-7 border-t">
          {week.map((d) => {
            const dateStr = getDateStr(d);
            const dayShifts = shiftsByDate.get(dateStr) || [];
            const isToday = isSameDay(d, new Date());
            const isCurrentMonth = isSameMonth(d, currentDate);

            return (
              <div
                key={dateStr}
                className={`min-h-[80px] p-1 border-r last:border-r-0 ${
                  !isCurrentMonth ? "bg-muted/20 opacity-50" : ""
                } ${isToday ? "bg-primary/5" : ""}`}
              >
                <div className={`text-[10px] font-medium mb-0.5 ${
                  isToday ? "text-primary font-bold" : "text-muted-foreground"
                }`}>
                  {format(d, "d")}
                </div>
                <div className="space-y-0.5">
                  {dayShifts.slice(0, 3).map((s) => {
                    const staff = staffById.get(s.staffId);
                    const rot = rotById.get(s.rotationId);
                    if (!staff || !rot) return null;
                    return (
                      <div
                        key={s.id}
                        className="rounded px-1 py-0 text-[9px] font-medium truncate"
                        style={{
                          backgroundColor: staff.color + "18",
                          borderLeft: `2px solid ${staff.color}`,
                        }}
                        title={`${staff.name} - ${rot.name}${s.isExtra ? " (Extra)" : ""}`}
                      >
                        {rot.shortName}: {staff.name.replace("Dr. ", "")}
                        {s.isExtra && <span className="text-amber-600 dark:text-amber-400 ml-0.5">+</span>}
                      </div>
                    );
                  })}
                  {dayShifts.length > 3 && (
                    <div className="text-[9px] text-muted-foreground text-center">
                      +{dayShifts.length - 3} more
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      ))}
    </div>
  );
}
