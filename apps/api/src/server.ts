import cors from "cors";
import cookieParser from "cookie-parser";
import express from "express";
import { env } from "./env.js";
import { authRouter } from "./routes/auth.js";
import { publicRouter } from "./routes/public.js";
import { requireAuth } from "./auth/middleware.js";
import { requirePermission } from "./auth/require-permission.js";
import { PermissionKey } from "@prisma/client";
import { adminAreasRouter } from "./routes/admin/areas.js";
import { adminCitiesRouter } from "./routes/admin/cities.js";
import { adminLocationsRouter } from "./routes/admin/locations.js";
import { adminDiseaseTypesRouter } from "./routes/admin/disease-types.js";
import { adminReportsRouter } from "./routes/admin/reports.js";
import { adminSettingsRouter } from "./routes/admin/settings.js";
import { adminDashboardRouter } from "./routes/admin/dashboard.js";
import { adminUsersRouter } from "./routes/admin/users.js";
import { adminAuditLogsRouter } from "./routes/admin/audit-logs.js";
import { adminRolesRouter } from "./routes/admin/roles.js";

export function createServer() {
  const app = express();
  app.use(express.json({ limit: "1mb" }));
  app.use(cookieParser());
  app.use(
    cors({
      origin: [env.WEB_ORIGIN, env.PUBLIC_ORIGIN],
      credentials: true,
    }),
  );

  app.get("/health", (_req, res) => res.json({ ok: true }));
  app.use("/auth", authRouter);
  app.use("/public", publicRouter);

  app.use("/admin", requireAuth);
  app.use("/admin/dashboard", requirePermission(PermissionKey.REPORT_READ), adminDashboardRouter);
  app.use("/admin/areas", requirePermission(PermissionKey.MASTERDATA_MANAGE), adminAreasRouter);
  app.use("/admin/cities", requirePermission(PermissionKey.MASTERDATA_MANAGE), adminCitiesRouter);
  app.use(
    "/admin/locations",
    requirePermission(PermissionKey.MASTERDATA_MANAGE),
    adminLocationsRouter,
  );
  app.use(
    "/admin/disease-types",
    requirePermission(PermissionKey.MASTERDATA_MANAGE),
    adminDiseaseTypesRouter,
  );
  app.use("/admin/reports", requirePermission(PermissionKey.REPORT_READ), adminReportsRouter);
  app.use("/admin/settings", requirePermission(PermissionKey.SETTINGS_MANAGE), adminSettingsRouter);
  app.use("/admin/users", requirePermission(PermissionKey.USERS_MANAGE), adminUsersRouter);
  app.use("/admin/roles", requirePermission(PermissionKey.USERS_MANAGE), adminRolesRouter);
  app.use("/admin/audit-logs", requirePermission(PermissionKey.ADMIN_ALL), adminAuditLogsRouter);

  return app;
}
