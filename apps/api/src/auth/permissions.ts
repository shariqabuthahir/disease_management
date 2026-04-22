import { PermissionKey } from "@prisma/client";
import { prisma } from "../prisma.js";

export async function getUserPermissions(userId: string): Promise<Set<PermissionKey>> {
  const rows = await prisma.userRole.findMany({
    where: { userId },
    select: {
      role: {
        select: {
          permissions: { select: { permission: { select: { key: true } } } }
        }
      }
    }
  });

  const keys = new Set<PermissionKey>();
  for (const r of rows) {
    for (const rp of r.role.permissions) keys.add(rp.permission.key);
  }

  if (keys.has("ADMIN_ALL")) {
    for (const key of Object.values(PermissionKey)) keys.add(key);
  }

  return keys;
}

