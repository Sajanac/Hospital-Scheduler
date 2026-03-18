import { sql } from "drizzle-orm";
import { pgTable, text, varchar, boolean, integer, serial } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod";

// Staff members
export const staff = pgTable("staff", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(),
  defaultShiftType: text("default_shift_type").notNull(), // "7on7off", "mf", "nocturnist"
  color: text("color").notNull().default("#4F98A3"),
});

export const insertStaffSchema = createInsertSchema(staff).omit({ id: true });
export type InsertStaff = z.infer<typeof insertStaffSchema>;
export type Staff = typeof staff.$inferSelect;

// Rotation types (teams/assignments)
export const rotations = pgTable("rotations", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(),
  shortName: text("short_name").notNull(),
  sortOrder: integer("sort_order").notNull().default(0),
});

export const insertRotationSchema = createInsertSchema(rotations).omit({ id: true });
export type InsertRotation = z.infer<typeof insertRotationSchema>;
export type Rotation = typeof rotations.$inferSelect;

// Shifts - the actual schedule blocks
export const shifts = pgTable("shifts", {
  id: serial("id").primaryKey(),
  staffId: integer("staff_id").notNull(),
  rotationId: integer("rotation_id").notNull(),
  date: text("date").notNull(), // YYYY-MM-DD format
  isExtra: boolean("is_extra").notNull().default(false),
});

export const insertShiftSchema = createInsertSchema(shifts).omit({ id: true });
export type InsertShift = z.infer<typeof insertShiftSchema>;
export type Shift = typeof shifts.$inferSelect;
