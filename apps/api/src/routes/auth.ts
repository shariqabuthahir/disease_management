import { Router } from "express";
import { z } from "zod";
import { prisma } from "../prisma.js";
import { env } from "../env.js";
import { signJwt } from "../auth/jwt.js";
import { verifyPassword } from "../auth/password.js";
import { requireAuth, type AuthedRequest } from "../auth/middleware.js";
import { getUserPermissions } from "../auth/permissions.js";

const loginSchema = z.object({
  identifier: z.string().min(1), // email or username
  password: z.string().min(8)
});

export const authRouter = Router();

authRouter.post("/login", async (req, res) => {
  const body = loginSchema.safeParse(req.body);
  if (!body.success) return res.status(400).json({ error: "invalid_body" });

  const identifier = body.data.identifier.toLowerCase();
  const user = await prisma.user.findFirst({
    where: {
      OR: [{ email: identifier }, { username: identifier }]
    }
  });

  if (!user || !user.isActive) return res.status(401).json({ error: "invalid_login" });

  const ok = await verifyPassword(user.passwordHash, body.data.password);
  if (!ok) return res.status(401).json({ error: "invalid_login" });

  const token = signJwt(user.id);
  res.cookie("auth", token, {
    httpOnly: true,
    sameSite: "lax",
    secure: env.COOKIE_SECURE,
    path: "/",
    maxAge: 7 * 24 * 60 * 60 * 1000
  });

  return res.json({ ok: true });
});

authRouter.post("/logout", async (_req, res) => {
  res.clearCookie("auth", { path: "/" });
  return res.json({ ok: true });
});

authRouter.get("/me", requireAuth, async (req, res) => {
  const userId = (req as AuthedRequest).userId;
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { id: true, email: true, username: true, isActive: true, createdAt: true }
  });
  const permissions = await getUserPermissions(userId);
  return res.json({ user, permissions: Array.from(permissions) });
});
