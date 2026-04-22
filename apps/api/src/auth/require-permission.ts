import type { NextFunction, Request, Response } from "express";
import { PermissionKey } from "@prisma/client";
import { getUserPermissions } from "./permissions.js";
import type { AuthedRequest } from "./middleware.js";

export function requirePermission(permission: PermissionKey) {
  return async (req: Request, res: Response, next: NextFunction) => {
    const userId = (req as AuthedRequest).userId;
    const perms = await getUserPermissions(userId);
    if (!perms.has(permission)) return res.status(403).json({ error: "forbidden" });
    return next();
  };
}

