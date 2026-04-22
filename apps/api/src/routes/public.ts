import { Router } from "express";
import { z } from "zod";
import { prisma } from "../prisma.js";

export const publicRouter = Router();

publicRouter.get("/settings/heatmap", async (_req, res) => {
  const radius = await prisma.setting.findUnique({ where: { key: "HEATMAP_RADIUS_M" } });
  const meters = Number((radius?.valueJson as any)?.meters ?? 300);
  return res.json({ radiusMeters: meters });
});

publicRouter.get("/disease-types", async (_req, res) => {
  const diseaseTypes = await prisma.diseaseType.findMany({
    where: { isActive: true },
    orderBy: { nameEn: "asc" },
    select: { id: true, nameEn: true, nameJa: true }
  });
  return res.json({ diseaseTypes });
});

publicRouter.get("/overview", async (req, res) => {
  const querySchema = z.object({
    from: z.string().datetime().optional(),
    to: z.string().datetime().optional(),
    diseaseTypeId: z.string().optional()
  });
  const query = querySchema.safeParse(req.query);
  if (!query.success) return res.status(400).json({ error: "invalid_query" });

  const where: Record<string, unknown> = { status: "PUBLISHED" };
  if (query.data.diseaseTypeId) where.diseaseTypeId = query.data.diseaseTypeId;
  if (query.data.from || query.data.to) {
    where.occurredAt = {
      ...(query.data.from ? { gte: new Date(query.data.from) } : {}),
      ...(query.data.to ? { lte: new Date(query.data.to) } : {})
    };
  }

  const [totalReports, sums] = await Promise.all([
    prisma.report.count({ where: where as never }),
    prisma.report.aggregate({
      where: where as never,
      _sum: { humanAffectedCount: true, animalAffectedCount: true }
    })
  ]);

  return res.json({
    totalReports,
    totalHumanAffected: sums._sum.humanAffectedCount ?? 0,
    totalAnimalAffected: sums._sum.animalAffectedCount ?? 0
  });
});

publicRouter.get("/reports", async (req, res) => {
  const querySchema = z.object({
    diseaseTypeId: z.string().optional(),
    from: z.string().datetime().optional(),
    to: z.string().datetime().optional(),
    limit: z.coerce.number().int().positive().max(200).default(50)
  });
  const query = querySchema.safeParse(req.query);
  if (!query.success) return res.status(400).json({ error: "invalid_query" });

  const where: Record<string, unknown> = { status: "PUBLISHED" };
  if (query.data.diseaseTypeId) where.diseaseTypeId = query.data.diseaseTypeId;
  if (query.data.from || query.data.to) {
    where.occurredAt = {
      ...(query.data.from ? { gte: new Date(query.data.from) } : {}),
      ...(query.data.to ? { lte: new Date(query.data.to) } : {})
    };
  }

  const reports = await prisma.report.findMany({
    where: where as never,
    orderBy: { occurredAt: "desc" },
    take: query.data.limit,
    include: {
      diseaseType: true,
      location: { include: { city: { include: { area: true } } } }
    }
  });

  return res.json({
    reports: reports.map((r) => ({
      id: r.id,
      occurredAt: r.occurredAt,
      subject: r.subject,
      humanAffectedCount: r.humanAffectedCount,
      animalAffectedCount: r.animalAffectedCount,
      remarks: r.remarks,
      diseaseType: { id: r.diseaseType.id, nameEn: r.diseaseType.nameEn, nameJa: r.diseaseType.nameJa },
      area: { nameEn: r.location.city.area.nameEn, nameJa: r.location.city.area.nameJa },
      city: { nameEn: r.location.city.nameEn, nameJa: r.location.city.nameJa },
      location: { osmDisplayName: r.location.osmDisplayName, lat: r.location.lat, lng: r.location.lng }
    }))
  });
});

publicRouter.get("/heatmap/points", async (req, res) => {
  const querySchema = z.object({
    diseaseTypeId: z.string().optional(),
    from: z.string().datetime().optional(),
    to: z.string().datetime().optional()
  });
  const query = querySchema.safeParse(req.query);
  if (!query.success) return res.status(400).json({ error: "invalid_query" });

  const where: Record<string, unknown> = { status: "PUBLISHED" };
  if (query.data.diseaseTypeId) where.diseaseTypeId = query.data.diseaseTypeId;
  if (query.data.from || query.data.to) {
    where.occurredAt = {
      ...(query.data.from ? { gte: new Date(query.data.from) } : {}),
      ...(query.data.to ? { lte: new Date(query.data.to) } : {})
    };
  }

  const reports = await prisma.report.findMany({
    where: where as never,
    include: { location: true }
  });

  const points = reports.map((r) => ({
    lat: r.location.lat,
    lng: r.location.lng,
    weight: Math.max(1, r.humanAffectedCount + r.animalAffectedCount)
  }));

  return res.json({ points });
});
