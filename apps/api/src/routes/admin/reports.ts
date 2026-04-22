import { Router } from "express";
import { ReportSubject, ReportStatus } from "@prisma/client";
import { z } from "zod";
import { prisma } from "../../prisma.js";
import { writeAuditLog } from "../../audit/audit.js";
import type { AuthedRequest } from "../../auth/middleware.js";
import { requirePermission } from "../../auth/require-permission.js";
import { PermissionKey } from "@prisma/client";
import { stringify } from "../../utils/csv.js";

const createSchema = z.object({
  diseaseTypeId: z.string().min(1),
  locationId: z.string().min(1),
  occurredAt: z.string().datetime(),
  subject: z.nativeEnum(ReportSubject),
  humanAffectedCount: z.number().int().nonnegative(),
  animalAffectedCount: z.number().int().nonnegative(),
  remarks: z.string().min(1)
});

export const adminReportsRouter = Router();

const updateSchema = createSchema.partial().extend({
  occurredAt: z.string().datetime().optional()
});

adminReportsRouter.get("/", async (req, res) => {
  const querySchema = z.object({
    diseaseTypeId: z.string().optional(),
    cityId: z.string().optional(),
    from: z.string().datetime().optional(),
    to: z.string().datetime().optional(),
    status: z.nativeEnum(ReportStatus).optional()
  });

  const query = querySchema.safeParse(req.query);
  if (!query.success) return res.status(400).json({ error: "invalid_query" });

  const where: Record<string, unknown> = {};
  if (query.data.diseaseTypeId) where.diseaseTypeId = query.data.diseaseTypeId;
  if (query.data.status) where.status = query.data.status;
  if (query.data.from || query.data.to) {
    where.occurredAt = {
      ...(query.data.from ? { gte: new Date(query.data.from) } : {}),
      ...(query.data.to ? { lte: new Date(query.data.to) } : {})
    };
  }

  const reports = await prisma.report.findMany({
    where: where as never,
    orderBy: { occurredAt: "desc" },
    include: {
      diseaseType: true,
      location: { include: { city: { include: { area: true } } } },
      createdBy: { select: { id: true, email: true, username: true } },
      approvedBy: { select: { id: true, email: true, username: true } }
    }
  });

  const filtered =
    query.data.cityId
      ? reports.filter((r) => r.location.cityId === query.data.cityId)
      : reports;

  return res.json({ reports: filtered });
});

adminReportsRouter.post("/", requirePermission(PermissionKey.REPORT_CREATE), async (req, res) => {
  const body = createSchema.safeParse(req.body);
  if (!body.success) return res.status(400).json({ error: "invalid_body" });

  const autoApprove = await prisma.setting.findUnique({ where: { key: "AUTO_APPROVE" } });
  const enabled = Boolean((autoApprove?.valueJson as any)?.enabled);

  const report = await prisma.report.create({
    data: {
      ...body.data,
      occurredAt: new Date(body.data.occurredAt),
      createdByUserId: (req as AuthedRequest).userId,
      status: enabled ? "PUBLISHED" : "PENDING_APPROVAL",
      isApproved: enabled,
      ...(enabled
        ? { approvedAt: new Date(), approvedByUserId: (req as AuthedRequest).userId }
        : {})
    }
  });

  await writeAuditLog({
    actorUserId: (req as AuthedRequest).userId,
    action: "REPORT_CREATE",
    entityType: "Report",
    entityId: report.id,
    afterJson: report,
    ip: req.ip,
    userAgent: req.get("user-agent")
  });

  return res.json({ report });
});

adminReportsRouter.put(
  "/:id",
  requirePermission(PermissionKey.REPORT_UPDATE),
  async (req, res) => {
    const id = z.string().min(1).parse(req.params.id);
    const body = updateSchema.safeParse(req.body);
    if (!body.success) return res.status(400).json({ error: "invalid_body" });

    const before = await prisma.report.findUnique({ where: { id } });
    if (!before) return res.status(404).json({ error: "not_found" });

    const report = await prisma.report.update({
      where: { id },
      data: {
        ...body.data,
        ...(body.data.occurredAt ? { occurredAt: new Date(body.data.occurredAt) } : {})
      }
    });

    await writeAuditLog({
      actorUserId: (req as AuthedRequest).userId,
      action: "REPORT_UPDATE",
      entityType: "Report",
      entityId: report.id,
      beforeJson: before,
      afterJson: report,
      ip: req.ip,
      userAgent: req.get("user-agent")
    });

    return res.json({ report });
  },
);

adminReportsRouter.post(
  "/:id/approve",
  requirePermission(PermissionKey.REPORT_APPROVE),
  async (req, res) => {
    const id = z.string().min(1).parse(req.params.id);
    const before = await prisma.report.findUnique({ where: { id } });
    if (!before) return res.status(404).json({ error: "not_found" });

    const report = await prisma.report.update({
      where: { id },
      data: {
        isApproved: true,
        status: "PUBLISHED",
        approvedAt: new Date(),
        approvedByUserId: (req as AuthedRequest).userId
      }
    });

    await writeAuditLog({
      actorUserId: (req as AuthedRequest).userId,
      action: "REPORT_APPROVE",
      entityType: "Report",
      entityId: report.id,
      beforeJson: before,
      afterJson: report,
      ip: req.ip,
      userAgent: req.get("user-agent")
    });

    return res.json({ report });
  },
);

adminReportsRouter.get(
  "/export.csv",
  requirePermission(PermissionKey.REPORT_EXPORT),
  async (req, res) => {
    const querySchema = z.object({
      diseaseTypeId: z.string().optional(),
      cityId: z.string().optional(),
      from: z.string().datetime().optional(),
      to: z.string().datetime().optional(),
      status: z.nativeEnum(ReportStatus).optional()
    });

    const query = querySchema.safeParse(req.query);
    if (!query.success) return res.status(400).json({ error: "invalid_query" });

    const where: Record<string, unknown> = {};
    if (query.data.diseaseTypeId) where.diseaseTypeId = query.data.diseaseTypeId;
    if (query.data.status) where.status = query.data.status;
    if (query.data.from || query.data.to) {
      where.occurredAt = {
        ...(query.data.from ? { gte: new Date(query.data.from) } : {}),
        ...(query.data.to ? { lte: new Date(query.data.to) } : {})
      };
    }

    const reports = await prisma.report.findMany({
      where: where as never,
      orderBy: { occurredAt: "desc" },
      include: {
        diseaseType: true,
        location: { include: { city: { include: { area: true } } } }
      }
    });

    const filtered =
      query.data.cityId
        ? reports.filter((r) => r.location.cityId === query.data.cityId)
        : reports;

    const csv = stringify(
      [
        "occurredAt",
        "status",
        "subject",
        "humanAffectedCount",
        "animalAffectedCount",
        "remarks",
        "diseaseEn",
        "diseaseJa",
        "areaEn",
        "areaJa",
        "cityEn",
        "cityJa",
        "osmDisplayName",
        "lat",
        "lng"
      ],
      filtered.map((r) => ({
        occurredAt: r.occurredAt.toISOString(),
        status: r.status,
        subject: r.subject,
        humanAffectedCount: r.humanAffectedCount,
        animalAffectedCount: r.animalAffectedCount,
        remarks: r.remarks,
        diseaseEn: r.diseaseType.nameEn,
        diseaseJa: r.diseaseType.nameJa,
        areaEn: r.location.city.area.nameEn,
        areaJa: r.location.city.area.nameJa,
        cityEn: r.location.city.nameEn,
        cityJa: r.location.city.nameJa,
        osmDisplayName: r.location.osmDisplayName,
        lat: r.location.lat,
        lng: r.location.lng
      })),
    );

    res.setHeader("content-type", "text/csv; charset=utf-8");
    res.setHeader("content-disposition", 'attachment; filename="reports.csv"');
    return res.send(csv);
  },
);
