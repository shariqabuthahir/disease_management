import { Router } from "express";
import { z } from "zod";
import { prisma } from "../../prisma.js";
import { writeAuditLog } from "../../audit/audit.js";
import type { AuthedRequest } from "../../auth/middleware.js";

const createSchema = z.object({
  areaId: z.string().min(1),
  nameEn: z.string().min(1),
  nameJa: z.string().min(1)
});

export const adminCitiesRouter = Router();

adminCitiesRouter.get("/", async (req, res) => {
  const areaId = z.string().optional().parse(req.query.areaId);
  const cities = await prisma.city.findMany({
    where: areaId ? { areaId } : undefined,
    orderBy: { nameEn: "asc" }
  });
  return res.json({ cities });
});

adminCitiesRouter.post("/", async (req, res) => {
  const body = createSchema.safeParse(req.body);
  if (!body.success) return res.status(400).json({ error: "invalid_body" });

  const city = await prisma.city.create({ data: body.data });
  await writeAuditLog({
    actorUserId: (req as AuthedRequest).userId,
    action: "CITY_CREATE",
    entityType: "City",
    entityId: city.id,
    afterJson: city,
    ip: req.ip,
    userAgent: req.get("user-agent")
  });
  return res.json({ city });
});

