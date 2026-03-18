import { randomBytes } from "crypto";
import type { Request, Response, NextFunction } from "express";

// In-memory token store (survives across requests, cleared on server restart)
const validTokens = new Set<string>();

const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD || "admin";

export function loginHandler(req: Request, res: Response) {
  const { password } = req.body;
  if (!password || password !== ADMIN_PASSWORD) {
    return res.status(401).json({ error: "Invalid password" });
  }
  const token = randomBytes(32).toString("hex");
  validTokens.add(token);
  return res.json({ token });
}

export function logoutHandler(req: Request, res: Response) {
  const authHeader = req.headers.authorization;
  if (authHeader?.startsWith("Bearer ")) {
    validTokens.delete(authHeader.slice(7));
  }
  return res.json({ ok: true });
}

export function checkAuthHandler(req: Request, res: Response) {
  const authHeader = req.headers.authorization;
  if (authHeader?.startsWith("Bearer ") && validTokens.has(authHeader.slice(7))) {
    return res.json({ authenticated: true });
  }
  return res.status(401).json({ authenticated: false });
}

/**
 * Middleware that protects admin-write routes.
 * Allows GET requests through (staff view needs them).
 * Blocks POST/PATCH/DELETE without a valid Bearer token.
 */
export function requireAdmin(req: Request, res: Response, next: NextFunction) {
  // GET requests are always public (staff view reads data)
  if (req.method === "GET") return next();

  const authHeader = req.headers.authorization;
  if (!authHeader?.startsWith("Bearer ") || !validTokens.has(authHeader.slice(7))) {
    return res.status(401).json({ error: "Admin authentication required" });
  }
  next();
}
