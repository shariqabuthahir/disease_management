import { Router } from "express";
import { PermissionKey } from "@prisma/client";
import { z } from "zod";
import { prisma } from "../../prisma.js";
import { writeAuditLog } from "../../audit/audit.js";
import type { AuthedRequest } from "../../auth/middleware.js";

export const adminRolesRouter = Router();

adminRolesRouter.get("/permissions", async (_req, res) => {
  return res.json({ permissionKeys: Object.values(PermissionKey) });
});

adminRolesRouter.get("/", async (_req, res) => {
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
  name: z.string().min(2),
  permissionKeys: z.array(z.nativeEnum(PermissionKey)).default([])
});

adminRolesRouter.post("/", async (req, res) => {
  const body = createSchema.safeParse(req.body);
  if (!body.success) return res.status(400).json({ error: "invalid_body" });

  const role = await prisma.role.create({ data: { name: body.data.name } });
  const perms = await prisma.permission.findMany({ where: { key: { in: body.data.permissionKeys } } });
  await prisma.rolePermission.createMany({
    data: perms.map((p) => ({ roleId: role.id, permissionId: p.id }))
  });

  await writeAuditLog({
    actorUserId: ((req as unknown as AuthedRequest).userId ?? null),
    action: "ROLE_CREATE",
    entityType: "Role",
    entityId: role.id,
    afterJson: { role, permissionKeys: body.data.permissionKeys },
    ip: req.ip,
    userAgent: req.get("user-agent")
  });

  return res.json({ role: { id: role.id, name: role.name } });
});

const setPermsSchema = z.object({
  permissionKeys: z.array(z.nativeEnum(PermissionKey)).default([])
});

adminRolesRouter.post("/:id/permissions", async (req, res) => {
  const id = z.string().min(1).parse(req.params.id);
  const body = setPermsSchema.safeParse(req.body);
  if (!body.success) return res.status(400).json({ error: "invalid_body" });

  const before = await prisma.rolePermission.findMany({
    where: { roleId: id },
    include: { permission: true }
  });

  await prisma.rolePermission.deleteMany({ where: { roleId: id } });
  const perms = await prisma.permission.findMany({ where: { key: { in: body.data.permissionKeys } } });
  await prisma.rolePermission.createMany({
    data: perms.map((p) => ({ roleId: id, permissionId: p.id }))
  });

  const after = await prisma.rolePermission.findMany({
    where: { roleId: id },
    include: { permission: true }
  });

  await writeAuditLog({
    actorUserId: ((req as unknown as AuthedRequest).userId ?? null),
    action: "ROLE_SET_PERMISSIONS",
    entityType: "Role",
    entityId: id,
    beforeJson: before.map((b) => b.permission.key),
    afterJson: after.map((a) => a.permission.key),
    ip: req.ip,
    userAgent: req.get("user-agent")
  });

  return res.json({ ok: true });
});
