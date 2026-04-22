import { Router } from "express";
import { z } from "zod";
import { prisma } from "../../prisma.js";
import { writeAuditLog } from "../../audit/audit.js";
import type { AuthedRequest } from "../../auth/middleware.js";

const upsertSchema = z.object({
  nameEn: z.string().min(1),
  nameJa: z.string().min(1)
});

export const adminAreasRouter = Router();

adminAreasRouter.get("/", async (_req, res) => {
  const areas = await prisma.area.findMany({ orderBy: { nameEn: "asc" } });
  return res.json({ areas });
});

adminAreasRouter.post("/", async (req, res) => {
  const body = upsertSchema.safeParse(req.body);
  if (!body.success) return res.status(400).json({ error: "invalid_body" });

  const area = await prisma.area.create({ data: body.data });
  await writeAuditLog({
    actorUserId: (req as AuthedRequest).userId,
    action: "AREA_CREATE",
    entityType: "Area",
    entityId: area.id,
    afterJson: area,
    ip: req.ip,
    userAgent: req.get("user-agent")
  });
  return res.json({ area });
});

