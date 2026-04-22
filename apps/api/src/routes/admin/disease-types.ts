import { Router } from "express";
import { z } from "zod";
import { prisma } from "../../prisma.js";
import { writeAuditLog } from "../../audit/audit.js";
import type { AuthedRequest } from "../../auth/middleware.js";

const createSchema = z.object({
  nameEn: z.string().min(1),
  nameJa: z.string().min(1),
  isActive: z.boolean().optional()
});

export const adminDiseaseTypesRouter = Router();

adminDiseaseTypesRouter.get("/", async (_req, res) => {
  const diseaseTypes = await prisma.diseaseType.findMany({ orderBy: { nameEn: "asc" } });
  return res.json({ diseaseTypes });
});

adminDiseaseTypesRouter.post("/", async (req, res) => {
  const body = createSchema.safeParse(req.body);
  if (!body.success) return res.status(400).json({ error: "invalid_body" });

  const diseaseType = await prisma.diseaseType.create({
    data: { ...body.data, isActive: body.data.isActive ?? true }
  });
  await writeAuditLog({
    actorUserId: (req as AuthedRequest).userId,
    action: "DISEASETYPE_CREATE",
    entityType: "DiseaseType",
    entityId: diseaseType.id,
    afterJson: diseaseType,
    ip: req.ip,
    userAgent: req.get("user-agent")
  });

  return res.json({ diseaseType });
});

