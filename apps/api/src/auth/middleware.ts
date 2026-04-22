import type { NextFunction, Request, Response } from "express";
import { verifyJwt } from "./jwt.js";

export type AuthedRequest = Request & { userId: string };

export function requireAuth(req: Request, res: Response, next: NextFunction) {
  const token = req.cookies?.auth;
  if (!token) return res.status(401).json({ error: "unauthorized" });

  try {
    const payload = verifyJwt(token);
    (req as AuthedRequest).userId = payload.sub;
    return next();
  } catch {
    return res.status(401).json({ error: "unauthorized" });
  }
}

