import { Router } from "express";
import { z } from "zod";
import { prisma } from "../../prisma.js";
import { hashPassword } from "../../auth/password.js";
import { writeAuditLog } from "../../audit/audit.js";
import type { AuthedRequest } from "../../auth/middleware.js";

export const adminUsersRouter = Router();

adminUsersRouter.get("/", async (_req, res) => {
  const users = await prisma.user.findMany({
    orderBy: { createdAt: "desc" },
    select: { id: true, email: true, username: true, isActive: true, createdAt: true }
  });
  return res.json({ users });
});

adminUsersRouter.get("/roles", async (_req, res) => {
  const roles = await prisma.role.findMany({
    orderBy: { name: "asc" },
    include: { permissions: { include: { permission: true } } }
  });
  return res.json({
    roles: roles.map((r) => ({
      id: r.id,
      name: r.name,
      permissions: r.permissions.map((p) => p.permission.key)
    }))
  });
});

const createSchema = z.object({
  email: z.string().email(),
  username: z.string().min(3),
  password: z.string().min(8),
  roleIds: z.array(z.string().min(1)).min(1)
});

adminUsersRouter.post("/", async (req, res) => {
  const body = createSchema.safeParse(req.body);
  if (!body.success) return res.status(400).json({ error: "invalid_body" });

  const user = await prisma.user.create({
    data: {
      email: body.data.email.toLowerCase(),
      username: body.data.username.toLowerCase(),
      passwordHash: await hashPassword(body.data.password)
    }
  });

  await prisma.userRole.createMany({
    data: body.data.roleIds.map((roleId) => ({ userId: user.id, roleId }))
  });

  await writeAuditLog({
    actorUserId: ((req as unknown as AuthedRequest).userId ?? null),
    action: "USER_CREATE",
    entityType: "User",
    entityId: user.id,
    afterJson: { ...user, passwordHash: "[redacted]" },
    ip: req.ip,
    userAgent: req.get("user-agent")
  });

  return res.json({ user: { id: user.id, email: user.email, username: user.username } });
});

const setRolesSchema = z.object({
  roleIds: z.array(z.string().min(1)).min(1)
});

adminUsersRouter.post("/:id/roles", async (req, res) => {
  const id = z.string().min(1).parse(req.params.id);
  const body = setRolesSchema.safeParse(req.body);
  if (!body.success) return res.status(400).json({ error: "invalid_body" });

  const before = await prisma.userRole.findMany({ where: { userId: id } });

  await prisma.userRole.deleteMany({ where: { userId: id } });
  await prisma.userRole.createMany({
    data: body.data.roleIds.map((roleId) => ({ userId: id, roleId }))
  });

  const after = await prisma.userRole.findMany({ where: { userId: id } });

  await writeAuditLog({
    actorUserId: ((req as unknown as AuthedRequest).userId ?? null),
    action: "USER_SET_ROLES",
    entityType: "User",
    entityId: id,
    beforeJson: before,
    afterJson: after,
    ip: req.ip,
    userAgent: req.get("user-agent")
  });

  return res.json({ ok: true });
});
