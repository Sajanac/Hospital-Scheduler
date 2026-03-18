import { eq, and, gte, lte } from "drizzle-orm";
import {
  type Staff, type InsertStaff,
  type Rotation, type InsertRotation,
  type Shift, type InsertShift,
  staff as staffTable,
  rotations as rotationsTable,
  shifts as shiftsTable,
} from "@shared/schema";
import { getDb, hasDatabaseUrl } from "./db";

// ─── Interface ───
export interface IStorage {
  getStaff(): Promise<Staff[]>;
  getStaffById(id: number): Promise<Staff | undefined>;
  createStaff(s: InsertStaff): Promise<Staff>;
  updateStaff(id: number, s: Partial<InsertStaff>): Promise<Staff | undefined>;
  deleteStaff(id: number): Promise<boolean>;

  getRotations(): Promise<Rotation[]>;
  getRotationById(id: number): Promise<Rotation | undefined>;
  createRotation(r: InsertRotation): Promise<Rotation>;
  updateRotation(id: number, r: Partial<InsertRotation>): Promise<Rotation | undefined>;
  deleteRotation(id: number): Promise<boolean>;

  getShifts(): Promise<Shift[]>;
  getShiftsByDateRange(startDate: string, endDate: string): Promise<Shift[]>;
  getShiftsByStaff(staffId: number): Promise<Shift[]>;
  createShift(s: InsertShift): Promise<Shift>;
  updateShift(id: number, s: Partial<InsertShift>): Promise<Shift | undefined>;
  deleteShift(id: number): Promise<boolean>;

  seed(): Promise<void>;
}

// ─── PostgreSQL Storage ───
export class PgStorage implements IStorage {
  private get db() {
    return getDb();
  }

  async getStaff(): Promise<Staff[]> {
    return this.db.select().from(staffTable).orderBy(staffTable.name);
  }

  async getStaffById(id: number): Promise<Staff | undefined> {
    const [row] = await this.db.select().from(staffTable).where(eq(staffTable.id, id));
    return row;
  }

  async createStaff(s: InsertStaff): Promise<Staff> {
    const [row] = await this.db.insert(staffTable).values(s).returning();
    return row;
  }

  async updateStaff(id: number, s: Partial<InsertStaff>): Promise<Staff | undefined> {
    const [row] = await this.db.update(staffTable).set(s).where(eq(staffTable.id, id)).returning();
    return row;
  }

  async deleteStaff(id: number): Promise<boolean> {
    await this.db.delete(shiftsTable).where(eq(shiftsTable.staffId, id));
    const result = await this.db.delete(staffTable).where(eq(staffTable.id, id)).returning();
    return result.length > 0;
  }

  async getRotations(): Promise<Rotation[]> {
    return this.db.select().from(rotationsTable).orderBy(rotationsTable.sortOrder);
  }

  async getRotationById(id: number): Promise<Rotation | undefined> {
    const [row] = await this.db.select().from(rotationsTable).where(eq(rotationsTable.id, id));
    return row;
  }

  async createRotation(r: InsertRotation): Promise<Rotation> {
    const [row] = await this.db.insert(rotationsTable).values(r).returning();
    return row;
  }

  async updateRotation(id: number, r: Partial<InsertRotation>): Promise<Rotation | undefined> {
    const [row] = await this.db.update(rotationsTable).set(r).where(eq(rotationsTable.id, id)).returning();
    return row;
  }

  async deleteRotation(id: number): Promise<boolean> {
    await this.db.delete(shiftsTable).where(eq(shiftsTable.rotationId, id));
    const result = await this.db.delete(rotationsTable).where(eq(rotationsTable.id, id)).returning();
    return result.length > 0;
  }

  async getShifts(): Promise<Shift[]> {
    return this.db.select().from(shiftsTable).orderBy(shiftsTable.date);
  }

  async getShiftsByDateRange(startDate: string, endDate: string): Promise<Shift[]> {
    return this.db.select().from(shiftsTable)
      .where(and(gte(shiftsTable.date, startDate), lte(shiftsTable.date, endDate)))
      .orderBy(shiftsTable.date);
  }

  async getShiftsByStaff(staffId: number): Promise<Shift[]> {
    return this.db.select().from(shiftsTable)
      .where(eq(shiftsTable.staffId, staffId))
      .orderBy(shiftsTable.date);
  }

  async createShift(s: InsertShift): Promise<Shift> {
    const [row] = await this.db.insert(shiftsTable).values(s).returning();
    return row;
  }

  async updateShift(id: number, s: Partial<InsertShift>): Promise<Shift | undefined> {
    const [row] = await this.db.update(shiftsTable).set(s).where(eq(shiftsTable.id, id)).returning();
    return row;
  }

  async deleteShift(id: number): Promise<boolean> {
    const result = await this.db.delete(shiftsTable).where(eq(shiftsTable.id, id)).returning();
    return result.length > 0;
  }

  async seed(): Promise<void> {
    // Check if already seeded
    const existingStaff = await this.db.select().from(staffTable).limit(1);
    if (existingStaff.length > 0) return;

    // Seed rotations
    await this.db.insert(rotationsTable).values([
      { name: "Admitting", shortName: "ADM", sortOrder: 1 },
      { name: "8:100 Team A", shortName: "8A", sortOrder: 2 },
      { name: "8:100 Team B", shortName: "8B", sortOrder: 3 },
      { name: "8:100 Team C", shortName: "8C", sortOrder: 4 },
      { name: "8:200 Team D", shortName: "8D", sortOrder: 5 },
      { name: "8:200 Team E", shortName: "8E", sortOrder: 6 },
      { name: "6:100", shortName: "6:1", sortOrder: 7 },
      { name: "ED Boarders", shortName: "ED", sortOrder: 8 },
      { name: "Nocturnist", shortName: "NOC", sortOrder: 9 },
    ]);

    // Seed staff
    const colors = [
      "#4F98A3", "#6DAA45", "#BB653B", "#7A39BB", "#A13544",
      "#006494", "#D19900", "#964219", "#437A22", "#A12C7B",
      "#DA7101", "#01696F",
    ];
    const staffData = [
      { name: "Dr. Acharya", defaultShiftType: "7on7off" },
      { name: "Dr. Patel", defaultShiftType: "7on7off" },
      { name: "Dr. Kim", defaultShiftType: "7on7off" },
      { name: "Dr. Johnson", defaultShiftType: "mf" },
      { name: "Dr. Garcia", defaultShiftType: "mf" },
      { name: "Dr. Chen", defaultShiftType: "nocturnist" },
      { name: "Dr. Williams", defaultShiftType: "7on7off" },
      { name: "Dr. Brown", defaultShiftType: "7on7off" },
      { name: "Dr. Davis", defaultShiftType: "7on7off" },
      { name: "Dr. Martinez", defaultShiftType: "mf" },
      { name: "Dr. Wilson", defaultShiftType: "nocturnist" },
      { name: "Dr. Lee", defaultShiftType: "7on7off" },
    ];

    await this.db.insert(staffTable).values(
      staffData.map((s, i) => ({ ...s, color: colors[i % colors.length] }))
    );

    console.log("Database seeded with default rotations and staff.");
  }
}

// ─── In-Memory Storage (for local dev without DATABASE_URL) ───
const STAFF_COLORS = [
  "#4F98A3", "#6DAA45", "#BB653B", "#7A39BB", "#A13544",
  "#006494", "#D19900", "#964219", "#437A22", "#A12C7B",
  "#DA7101", "#01696F",
];

export class MemStorage implements IStorage {
  private staffMap: Map<number, Staff>;
  private rotationMap: Map<number, Rotation>;
  private shiftMap: Map<number, Shift>;
  private nextStaffId = 1;
  private nextRotationId = 1;
  private nextShiftId = 1;

  constructor() {
    this.staffMap = new Map();
    this.rotationMap = new Map();
    this.shiftMap = new Map();
  }

  async seed(): Promise<void> {
    // Seed rotations
    const rotationData = [
      { name: "Admitting", shortName: "ADM", sortOrder: 1 },
      { name: "8:100 Team A", shortName: "8A", sortOrder: 2 },
      { name: "8:100 Team B", shortName: "8B", sortOrder: 3 },
      { name: "8:100 Team C", shortName: "8C", sortOrder: 4 },
      { name: "8:200 Team D", shortName: "8D", sortOrder: 5 },
      { name: "8:200 Team E", shortName: "8E", sortOrder: 6 },
      { name: "6:100", shortName: "6:1", sortOrder: 7 },
      { name: "ED Boarders", shortName: "ED", sortOrder: 8 },
      { name: "Nocturnist", shortName: "NOC", sortOrder: 9 },
    ];
    for (const r of rotationData) {
      await this.createRotation(r);
    }

    // Seed staff
    const staffData = [
      { name: "Dr. Acharya", defaultShiftType: "7on7off" },
      { name: "Dr. Patel", defaultShiftType: "7on7off" },
      { name: "Dr. Kim", defaultShiftType: "7on7off" },
      { name: "Dr. Johnson", defaultShiftType: "mf" },
      { name: "Dr. Garcia", defaultShiftType: "mf" },
      { name: "Dr. Chen", defaultShiftType: "nocturnist" },
      { name: "Dr. Williams", defaultShiftType: "7on7off" },
      { name: "Dr. Brown", defaultShiftType: "7on7off" },
      { name: "Dr. Davis", defaultShiftType: "7on7off" },
      { name: "Dr. Martinez", defaultShiftType: "mf" },
      { name: "Dr. Wilson", defaultShiftType: "nocturnist" },
      { name: "Dr. Lee", defaultShiftType: "7on7off" },
    ];
    for (let i = 0; i < staffData.length; i++) {
      await this.createStaff({ ...staffData[i], color: STAFF_COLORS[i % STAFF_COLORS.length] });
    }

    // Seed some shifts for March 2026
    const staffIds = Array.from(this.staffMap.keys());
    const rotationIds = Array.from(this.rotationMap.keys());

    for (let day = 15; day <= 28; day++) {
      const date = `2026-03-${String(day).padStart(2, "0")}`;
      const dayOfWeek = new Date(2026, 2, day).getDay();

      for (let r = 0; r < Math.min(8, rotationIds.length); r++) {
        const rotation = this.rotationMap.get(rotationIds[r])!;
        if (rotation.shortName === "NOC") continue;

        const staffIndex = (day + r) % staffIds.length;
        const staffMember = this.staffMap.get(staffIds[staffIndex])!;

        if (staffMember.defaultShiftType === "mf" && (dayOfWeek === 0 || dayOfWeek === 6)) continue;
        if (staffMember.defaultShiftType === "nocturnist") continue;

        const isExtra = staffMember.defaultShiftType === "7on7off" && day > 21 && r < 2;

        await this.createShift({
          staffId: staffIds[staffIndex],
          rotationId: rotationIds[r],
          date,
          isExtra,
        });
      }

      // Nocturnists
      const nocturnists = staffIds.filter((id) => this.staffMap.get(id)!.defaultShiftType === "nocturnist");
      if (nocturnists.length > 0) {
        const nocRotation = rotationIds.find((id) => this.rotationMap.get(id)!.shortName === "NOC");
        if (nocRotation) {
          await this.createShift({
            staffId: nocturnists[day % nocturnists.length],
            rotationId: nocRotation,
            date,
            isExtra: false,
          });
        }
      }
    }
    console.log("In-memory storage seeded with demo data.");
  }

  async getStaff(): Promise<Staff[]> {
    return Array.from(this.staffMap.values()).sort((a, b) => a.name.localeCompare(b.name));
  }

  async getStaffById(id: number): Promise<Staff | undefined> {
    return this.staffMap.get(id);
  }

  async createStaff(s: InsertStaff): Promise<Staff> {
    const id = this.nextStaffId++;
    const color = s.color || STAFF_COLORS[this.staffMap.size % STAFF_COLORS.length];
    const staffRow: Staff = { id, name: s.name, defaultShiftType: s.defaultShiftType, color };
    this.staffMap.set(id, staffRow);
    return staffRow;
  }

  async updateStaff(id: number, s: Partial<InsertStaff>): Promise<Staff | undefined> {
    const existing = this.staffMap.get(id);
    if (!existing) return undefined;
    const updated = { ...existing, ...s };
    this.staffMap.set(id, updated);
    return updated;
  }

  async deleteStaff(id: number): Promise<boolean> {
    for (const [shiftId, shift] of this.shiftMap) {
      if (shift.staffId === id) this.shiftMap.delete(shiftId);
    }
    return this.staffMap.delete(id);
  }

  async getRotations(): Promise<Rotation[]> {
    return Array.from(this.rotationMap.values()).sort((a, b) => a.sortOrder - b.sortOrder);
  }

  async getRotationById(id: number): Promise<Rotation | undefined> {
    return this.rotationMap.get(id);
  }

  async createRotation(r: InsertRotation): Promise<Rotation> {
    const id = this.nextRotationId++;
    const rotation: Rotation = { id, name: r.name, shortName: r.shortName, sortOrder: r.sortOrder ?? 0 };
    this.rotationMap.set(id, rotation);
    return rotation;
  }

  async updateRotation(id: number, r: Partial<InsertRotation>): Promise<Rotation | undefined> {
    const existing = this.rotationMap.get(id);
    if (!existing) return undefined;
    const updated = { ...existing, ...r };
    this.rotationMap.set(id, updated);
    return updated;
  }

  async deleteRotation(id: number): Promise<boolean> {
    for (const [shiftId, shift] of this.shiftMap) {
      if (shift.rotationId === id) this.shiftMap.delete(shiftId);
    }
    return this.rotationMap.delete(id);
  }

  async getShifts(): Promise<Shift[]> {
    return Array.from(this.shiftMap.values()).sort((a, b) => a.date.localeCompare(b.date));
  }

  async getShiftsByDateRange(startDate: string, endDate: string): Promise<Shift[]> {
    return Array.from(this.shiftMap.values())
      .filter((s) => s.date >= startDate && s.date <= endDate)
      .sort((a, b) => a.date.localeCompare(b.date));
  }

  async getShiftsByStaff(staffId: number): Promise<Shift[]> {
    return Array.from(this.shiftMap.values())
      .filter((s) => s.staffId === staffId)
      .sort((a, b) => a.date.localeCompare(b.date));
  }

  async createShift(s: InsertShift): Promise<Shift> {
    const id = this.nextShiftId++;
    const shift: Shift = { id, staffId: s.staffId, rotationId: s.rotationId, date: s.date, isExtra: s.isExtra ?? false };
    this.shiftMap.set(id, shift);
    return shift;
  }

  async updateShift(id: number, s: Partial<InsertShift>): Promise<Shift | undefined> {
    const existing = this.shiftMap.get(id);
    if (!existing) return undefined;
    const updated = { ...existing, ...s };
    this.shiftMap.set(id, updated);
    return updated;
  }

  async deleteShift(id: number): Promise<boolean> {
    return this.shiftMap.delete(id);
  }
}

// ─── Factory: Pick storage based on DATABASE_URL ───
function createStorage(): IStorage {
  if (hasDatabaseUrl()) {
    console.log("Using PostgreSQL storage.");
    return new PgStorage();
  }
  console.log("No DATABASE_URL found — using in-memory storage (data will reset on restart).");
  return new MemStorage();
}

export const storage = createStorage();
