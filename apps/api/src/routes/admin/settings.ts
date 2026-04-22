import { Router } from "express";
import { z } from "zod";
import { prisma } from "../../prisma.js";
import { writeAuditLog } from "../../audit/audit.js";
import type { AuthedRequest } from "../../auth/middleware.js";

export const adminSettingsRouter = Router();

adminSettingsRouter.get("/", async (_req, res) => {
  const settings = await prisma.setting.findMany({ orderBy: { key: "asc" } });
  return res.json({ settings });
});

const upsertSchema = z.object({
  key: z.string().min(1),
  valueJson: z.unknown()
});

adminSettingsRouter.post("/", async (req, res) => {
  const body = upsertSchema.safeParse(req.body);
  if (!body.success) return res.status(400).json({ error: "invalid_body" });

  const before = await prisma.setting.findUnique({ where: { key: body.data.key } });
  const setting = await prisma.setting.upsert({
    where: { key: body.data.key },
    update: { valueJson: body.data.valueJson as never },
    create: { key: body.data.key, valueJson: body.data.valueJson as never }
  });

  await writeAuditLog({
    actorUserId: (req as AuthedRequest).userId,
    action: "SETTING_UPSERT",
    entityType: "Setting",
    entityId: setting.key,
    beforeJson: before,
    afterJson: setting,
    ip: req.ip,
    userAgent: req.get("user-agent")
  });

  return res.json({ setting });
});

