import { Router } from "express";
import { z } from "zod";
import { prisma } from "../../prisma.js";
import { writeAuditLog } from "../../audit/audit.js";
import type { AuthedRequest } from "../../auth/middleware.js";

const createSchema = z.object({
  cityId: z.string().min(1),
  osmPlaceId: z.string().min(1),
  osmDisplayName: z.string().min(1),
  lat: z.number().finite(),
  lng: z.number().finite()
});

export const adminLocationsRouter = Router();

adminLocationsRouter.get("/", async (req, res) => {
  const cityId = z.string().optional().parse(req.query.cityId);
  const locations = await prisma.location.findMany({
    where: cityId ? { cityId } : undefined,
    orderBy: { createdAt: "desc" },
    include: { city: { include: { area: true } } }
  });
  return res.json({ locations });
});

adminLocationsRouter.post("/", async (req, res) => {
  const body = createSchema.safeParse(req.body);
  if (!body.success) return res.status(400).json({ error: "invalid_body" });

  const location = await prisma.location.create({ data: body.data });
  await writeAuditLog({
    actorUserId: (req as AuthedRequest).userId,
    action: "LOCATION_CREATE",
    entityType: "Location",
    entityId: location.id,
    afterJson: location,
    ip: req.ip,
    userAgent: req.get("user-agent")
  });

  return res.json({ location });
});

