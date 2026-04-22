import { Router } from "express";
import { z } from "zod";
import { prisma } from "../../prisma.js";
import type { Prisma } from "@prisma/client";

export const adminDashboardRouter = Router();

adminDashboardRouter.get("/kpis", async (req, res) => {
  const querySchema = z.object({
    from: z.string().datetime().optional(),
    to: z.string().datetime().optional()
  });
  const query = querySchema.safeParse(req.query);
  if (!query.success) return res.status(400).json({ error: "invalid_query" });

  const from = query.data.from ? new Date(query.data.from) : undefined;
  const to = query.data.to ? new Date(query.data.to) : undefined;

  const where: Prisma.ReportWhereInput = {};
  if (from || to) {
    where.occurredAt = {
      ...(from ? { gte: from } : {}),
      ...(to ? { lte: to } : {})
    };
  }

  const [total, pending, published] = await Promise.all([
    prisma.report.count({ where }),
    prisma.report.count({ where: { ...where, status: "PENDING_APPROVAL" } }),
    prisma.report.count({ where: { ...where, status: "PUBLISHED" } })
  ]);

  const affected = await prisma.report.aggregate({
    where,
    _sum: { humanAffectedCount: true, animalAffectedCount: true }
  });

  return res.json({
    totalReports: total,
    pendingReports: pending,
    publishedReports: published,
    totalHumanAffected: affected._sum.humanAffectedCount ?? 0,
    totalAnimalAffected: affected._sum.animalAffectedCount ?? 0
  });
});

adminDashboardRouter.get("/trend", async (req, res) => {
  const querySchema = z.object({
    bucket: z.enum(["day", "week", "month"]).default("day"),
    from: z.string().datetime().optional(),
    to: z.string().datetime().optional()
  });
  const query = querySchema.safeParse(req.query);
  if (!query.success) return res.status(400).json({ error: "invalid_query" });

  const from = query.data.from ? new Date(query.data.from) : new Date(Date.now() - 30 * 86400e3);
  const to = query.data.to ? new Date(query.data.to) : new Date();
  const bucket = query.data.bucket;

  const rows = await prisma.$queryRaw<
    Array<{
      bucket: Date;
      reports: bigint;
      human: bigint | null;
      animal: bigint | null;
    }>
  >`
    SELECT
      date_trunc(${bucket}, "occurredAt") AS bucket,
      COUNT(*)::bigint AS reports,
      SUM("humanAffectedCount")::bigint AS human,
      SUM("animalAffectedCount")::bigint AS animal
    FROM "Report"
    WHERE "occurredAt" >= ${from} AND "occurredAt" <= ${to}
    GROUP BY 1
    ORDER BY 1 ASC
  `;

  return res.json({
    bucket,
    points: rows.map((r) => ({
      bucket: r.bucket.toISOString(),
      reports: Number(r.reports),
      humanAffected: Number(r.human ?? 0n),
      animalAffected: Number(r.animal ?? 0n)
    }))
  });
});

adminDashboardRouter.get("/by-disease", async (req, res) => {
  const querySchema = z.object({
    from: z.string().datetime().optional(),
    to: z.string().datetime().optional()
  });
  const query = querySchema.safeParse(req.query);
  if (!query.success) return res.status(400).json({ error: "invalid_query" });

  const from = query.data.from ? new Date(query.data.from) : undefined;
  const to = query.data.to ? new Date(query.data.to) : undefined;

  const where: Prisma.ReportWhereInput = {};
  if (from || to) {
    where.occurredAt = {
      ...(from ? { gte: from } : {}),
      ...(to ? { lte: to } : {})
    };
  }

  const grouped = await prisma.report.groupBy({
    by: ["diseaseTypeId"],
    where,
    _count: { _all: true },
    _sum: { humanAffectedCount: true, animalAffectedCount: true }
  });

  const diseaseTypes = await prisma.diseaseType.findMany({
    where: { id: { in: grouped.map((g) => g.diseaseTypeId) } }
  });
  const map = new Map(diseaseTypes.map((d) => [d.id, d]));

  return res.json({
    rows: grouped
      .map((g) => ({
        diseaseTypeId: g.diseaseTypeId,
        nameEn: map.get(g.diseaseTypeId)?.nameEn ?? "",
        nameJa: map.get(g.diseaseTypeId)?.nameJa ?? "",
        reports: g._count._all,
        humanAffected: g._sum.humanAffectedCount ?? 0,
        animalAffected: g._sum.animalAffectedCount ?? 0
      }))
      .sort((a, b) => b.reports - a.reports)
  });
});

adminDashboardRouter.get("/by-city", async (req, res) => {
  const querySchema = z.object({
    from: z.string().datetime().optional(),
    to: z.string().datetime().optional()
  });
  const query = querySchema.safeParse(req.query);
  if (!query.success) return res.status(400).json({ error: "invalid_query" });

  const from = query.data.from ? new Date(query.data.from) : undefined;
  const to = query.data.to ? new Date(query.data.to) : undefined;

  const where: Prisma.ReportWhereInput = {};
  if (from || to) {
    where.occurredAt = {
      ...(from ? { gte: from } : {}),
      ...(to ? { lte: to } : {})
    };
  }

  const reports = await prisma.report.findMany({
    where,
    include: { location: { include: { city: { include: { area: true } } } } }
  });

  const agg = new Map<
    string,
    { cityId: string; cityEn: string; cityJa: string; areaEn: string; areaJa: string; reports: number }
  >();
  for (const r of reports) {
    const c = r.location.city;
    const key = c.id;
    const cur =
      agg.get(key) ??
      ({
        cityId: c.id,
        cityEn: c.nameEn,
        cityJa: c.nameJa,
        areaEn: c.area.nameEn,
        areaJa: c.area.nameJa,
        reports: 0
      } as const);
    agg.set(key, { ...cur, reports: cur.reports + 1 });
  }

  return res.json({ rows: Array.from(agg.values()).sort((a, b) => b.reports - a.reports) });
});
