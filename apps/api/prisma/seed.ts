import argon2 from "argon2";
import { PrismaClient, PermissionKey } from "@prisma/client";

const prisma = new PrismaClient();

async function upsertPermissions() {
  const perms: Array<{ key: PermissionKey; label: string }> = [
    { key: "ADMIN_ALL", label: "Admin: all access" },
    { key: "REPORT_CREATE", label: "Create reports" },
    { key: "REPORT_UPDATE", label: "Update reports" },
    { key: "REPORT_READ", label: "Read reports" },
    { key: "REPORT_APPROVE", label: "Approve/publish reports" },
    { key: "REPORT_EXPORT", label: "Export reports" },
    { key: "HEATMAP_VIEW", label: "View heatmap" },
    { key: "USERS_MANAGE", label: "Manage users" },
    { key: "MASTERDATA_MANAGE", label: "Manage master data" },
    { key: "SETTINGS_MANAGE", label: "Manage settings" }
  ];

  for (const p of perms) {
    await prisma.permission.upsert({
      where: { key: p.key },
      update: { label: p.label },
      create: p
    });
  }
}

async function ensureRole(name: string, permissionKeys: PermissionKey[]) {
  const role = await prisma.role.upsert({
    where: { name },
    update: {},
    create: { name }
  });

  const permissions = await prisma.permission.findMany({
    where: { key: { in: permissionKeys } }
  });

  await prisma.rolePermission.deleteMany({ where: { roleId: role.id } });
  await prisma.rolePermission.createMany({
    data: permissions.map((p) => ({ roleId: role.id, permissionId: p.id }))
  });

  return role;
}

async function upsertSettings() {
  await prisma.setting.upsert({
    where: { key: "AUTO_APPROVE" },
    update: {},
    create: { key: "AUTO_APPROVE", valueJson: { enabled: false } }
  });

  await prisma.setting.upsert({
    where: { key: "HEATMAP_RADIUS_M" },
    update: {},
    create: { key: "HEATMAP_RADIUS_M", valueJson: { meters: 300 } }
  });
}

async function ensureAdminUser(adminRoleId: string) {
  const email = "admin@example.com";
  const username = "admin";
  const passwordHash = await argon2.hash("admin12345");

  const user = await prisma.user.upsert({
    where: { email },
    update: { username, passwordHash, isActive: true },
    create: { email, username, passwordHash }
  });

  await prisma.userRole.upsert({
    where: { userId_roleId: { userId: user.id, roleId: adminRoleId } },
    update: {},
    create: { userId: user.id, roleId: adminRoleId }
  });
}

async function main() {
  await upsertPermissions();

  const adminRole = await ensureRole("Admin", ["ADMIN_ALL"]);
  await ensureRole("Data Entry", [
    "REPORT_CREATE",
    "REPORT_UPDATE",
    "REPORT_READ",
    "REPORT_EXPORT",
    "HEATMAP_VIEW"
  ]);
  await ensureRole("Viewer", ["REPORT_READ", "REPORT_EXPORT", "HEATMAP_VIEW"]);

  await upsertSettings();
  await ensureAdminUser(adminRole.id);
}

main()
  .then(async () => {
    await prisma.$disconnect();
  })
  .catch(async (e) => {
    // eslint-disable-next-line no-console
    console.error(e);
    await prisma.$disconnect();
    process.exit(1);
  });
