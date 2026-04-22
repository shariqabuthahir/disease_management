import { Router } from "express";
import { z } from "zod";
import { prisma } from "../../prisma.js";

export const adminAuditLogsRouter = Router();

adminAuditLogsRouter.get("/", async (req, res) => {
  const querySchema = z.object({
    entityType: z.string().optional(),
    entityId: z.string().optional(),
    limit: z.coerce.number().int().positive().max(200).default(50)
  });
  const query = querySchema.safeParse(req.query);
  if (!query.success) return res.status(400).json({ error: "invalid_query" });

  const logs = await prisma.auditLog.findMany({
    where: {
      ...(query.data.entityType ? { entityType: query.data.entityType } : {}),
      ...(query.data.entityId ? { entityId: query.data.entityId } : {})
    },
    orderBy: { createdAt: "desc" },
    take: query.data.limit,
    include: { actor: { select: { id: true, email: true, username: true } } }
  });

  return res.json({ logs });
});

