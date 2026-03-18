import type { Express } from "express";
import { createServer, type Server } from "http";
import { storage } from "./storage";
import { insertStaffSchema, insertRotationSchema, insertShiftSchema } from "@shared/schema";
import { loginHandler, logoutHandler, checkAuthHandler, requireAdmin } from "./auth";

export async function registerRoutes(
  httpServer: Server,
  app: Express
): Promise<Server> {

  // Seed default data on startup
  await storage.seed();

  // ── Auth ──
  app.post("/api/auth/login", loginHandler);
  app.post("/api/auth/logout", logoutHandler);
  app.get("/api/auth/check", checkAuthHandler);

  // Protect all data routes — GET passes through, POST/PATCH/DELETE require admin
  app.use("/api/staff", requireAdmin);
  app.use("/api/rotations", requireAdmin);
  app.use("/api/shifts", requireAdmin);

  // ── Staff ──
  app.get("/api/staff", async (_req, res) => {
    const staff = await storage.getStaff();
    res.json(staff);
  });

  app.post("/api/staff", async (req, res) => {
    const parsed = insertStaffSchema.safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ error: parsed.error.message });
    const staff = await storage.createStaff(parsed.data);
    res.status(201).json(staff);
  });

  app.patch("/api/staff/:id", async (req, res) => {
    const id = parseInt(req.params.id, 10);
    if (isNaN(id)) return res.status(400).json({ error: "Invalid ID" });
    const updated = await storage.updateStaff(id, req.body);
    if (!updated) return res.status(404).json({ error: "Staff not found" });
    res.json(updated);
  });

  app.delete("/api/staff/:id", async (req, res) => {
    const id = parseInt(req.params.id, 10);
    if (isNaN(id)) return res.status(400).json({ error: "Invalid ID" });
    const deleted = await storage.deleteStaff(id);
    if (!deleted) return res.status(404).json({ error: "Staff not found" });
    res.status(204).send();
  });

  // ── Rotations ──
  app.get("/api/rotations", async (_req, res) => {
    const rotations = await storage.getRotations();
    res.json(rotations);
  });

  app.post("/api/rotations", async (req, res) => {
    const parsed = insertRotationSchema.safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ error: parsed.error.message });
    const rotation = await storage.createRotation(parsed.data);
    res.status(201).json(rotation);
  });

  app.patch("/api/rotations/:id", async (req, res) => {
    const id = parseInt(req.params.id, 10);
    if (isNaN(id)) return res.status(400).json({ error: "Invalid ID" });
    const updated = await storage.updateRotation(id, req.body);
    if (!updated) return res.status(404).json({ error: "Rotation not found" });
    res.json(updated);
  });

  app.delete("/api/rotations/:id", async (req, res) => {
    const id = parseInt(req.params.id, 10);
    if (isNaN(id)) return res.status(400).json({ error: "Invalid ID" });
    const deleted = await storage.deleteRotation(id);
    if (!deleted) return res.status(404).json({ error: "Rotation not found" });
    res.status(204).send();
  });

  // ── Shifts ──
  app.get("/api/shifts", async (req, res) => {
    const { startDate, endDate, staffId } = req.query;
    if (staffId && typeof staffId === "string") {
      const shifts = await storage.getShiftsByStaff(parseInt(staffId, 10));
      return res.json(shifts);
    }
    if (startDate && endDate && typeof startDate === "string" && typeof endDate === "string") {
      const shifts = await storage.getShiftsByDateRange(startDate, endDate);
      return res.json(shifts);
    }
    const shifts = await storage.getShifts();
    res.json(shifts);
  });

  app.post("/api/shifts", async (req, res) => {
    const parsed = insertShiftSchema.safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ error: parsed.error.message });
    const shift = await storage.createShift(parsed.data);
    res.status(201).json(shift);
  });

  app.post("/api/shifts/bulk", async (req, res) => {
    const { shifts: shiftDataArr } = req.body;
    if (!Array.isArray(shiftDataArr)) return res.status(400).json({ error: "Expected shifts array" });
    const created = [];
    for (const s of shiftDataArr) {
      const parsed = insertShiftSchema.safeParse(s);
      if (parsed.success) {
        created.push(await storage.createShift(parsed.data));
      }
    }
    res.status(201).json(created);
  });

  app.patch("/api/shifts/:id", async (req, res) => {
    const id = parseInt(req.params.id, 10);
    if (isNaN(id)) return res.status(400).json({ error: "Invalid ID" });
    const updated = await storage.updateShift(id, req.body);
    if (!updated) return res.status(404).json({ error: "Shift not found" });
    res.json(updated);
  });

  app.delete("/api/shifts/:id", async (req, res) => {
    const id = parseInt(req.params.id, 10);
    if (isNaN(id)) return res.status(400).json({ error: "Invalid ID" });
    const deleted = await storage.deleteShift(id);
    if (!deleted) return res.status(404).json({ error: "Shift not found" });
    res.status(204).send();
  });

  return httpServer;
}
