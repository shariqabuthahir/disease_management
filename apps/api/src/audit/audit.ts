import { prisma } from "../prisma.js";

export async function writeAuditLog(args: {
  actorUserId?: string | null;
  action: string;
  entityType: string;
  entityId?: string | null;
  beforeJson?: unknown;
  afterJson?: unknown;
  ip?: string | null;
  userAgent?: string | null;
}) {
  await prisma.auditLog.create({
    data: {
      actorUserId: args.actorUserId ?? null,
      action: args.action,
      entityType: args.entityType,
      entityId: args.entityId ?? null,
      beforeJson: (args.beforeJson as never) ?? null,
      afterJson: (args.afterJson as never) ?? null,
      ip: args.ip ?? null,
      userAgent: args.userAgent ?? null
    }
  });
}

