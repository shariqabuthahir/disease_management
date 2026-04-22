import { PrismaClient, ReportSubject } from "@prisma/client";

const prisma = new PrismaClient();

function makeRng(seed: number) {
  let state = seed >>> 0;
  return {
    next() {
      state = (1664525 * state + 1013904223) >>> 0;
      return state / 0xffffffff;
    },
    int(min: number, maxInclusive: number) {
      const r = this.next();
      return min + Math.floor(r * (maxInclusive - min + 1));
    },
    pick<T>(arr: T[]) {
      return arr[this.int(0, arr.length - 1)]!;
    }
  };
}

function jitterLatLng(baseLat: number, baseLng: number, meters: number, rng: ReturnType<typeof makeRng>) {
  const dLat = (rng.next() * 2 - 1) * (meters / 111_320);
  const dLng = (rng.next() * 2 - 1) * (meters / (111_320 * Math.cos((baseLat * Math.PI) / 180)));
  return { lat: baseLat + dLat, lng: baseLng + dLng };
}

async function upsertArea(nameEn: string, nameJa: string) {
  return prisma.area.upsert({
    where: { nameEn },
    update: { nameJa },
    create: { nameEn, nameJa }
  });
}

async function upsertCity(areaId: string, nameEn: string, nameJa: string) {
  return prisma.city.upsert({
    where: { areaId_nameEn: { areaId, nameEn } },
    update: { nameJa },
    create: { areaId, nameEn, nameJa }
  });
}

async function ensureDiseases() {
  // reuse/ensure common disease types exist
  const diseases = [
    ["Influenza", "インフルエンザ"],
    ["COVID-19", "新型コロナ"],
    ["Dengue", "デング熱"],
    ["Rabies", "狂犬病"],
    ["Avian influenza", "鳥インフルエンザ"],
    ["Foot-and-mouth disease", "口蹄疫"]
  ] as const;

  const rows = [];
  for (const [nameEn, nameJa] of diseases) {
    rows.push(
      await prisma.diseaseType.upsert({
        where: { nameEn },
        update: { nameJa, isActive: true },
        create: { nameEn, nameJa, isActive: true }
      }),
    );
  }
  return rows;
}

async function main() {
  const seed = Number(process.env.SAMPLE_SEED ?? 20260419);
  const rng = makeRng(seed ^ 0xa5a5a5a5);

  const admin = await prisma.user.findUnique({ where: { email: "admin@example.com" } });
  if (!admin) throw new Error("Admin user not found. Run prisma:seed first.");

  // Cleanup only UAE sample data
  await prisma.report.deleteMany({ where: { remarks: { startsWith: "[SAMPLE-UAE]" } } });
  await prisma.location.deleteMany({ where: { osmPlaceId: { startsWith: "uae-sample-" } } });

  const dubaiArea = await upsertArea("Dubai", "ドバイ");
  const abuDhabiArea = await upsertArea("Abu Dhabi", "アブダビ");

  const cities = [
    { areaId: dubaiArea.id, nameEn: "Dubai", nameJa: "ドバイ", center: { lat: 25.2048, lng: 55.2708 } },
    { areaId: dubaiArea.id, nameEn: "Jebel Ali", nameJa: "ジュベル・アリ", center: { lat: 24.9857, lng: 55.0637 } },
    { areaId: abuDhabiArea.id, nameEn: "Abu Dhabi", nameJa: "アブダビ", center: { lat: 24.4539, lng: 54.3773 } },
    { areaId: abuDhabiArea.id, nameEn: "Al Ain", nameJa: "アル・アイン", center: { lat: 24.1302, lng: 55.8023 } }
  ] as const;

  const cityRows = [];
  for (const c of cities) {
    cityRows.push(await upsertCity(c.areaId, c.nameEn, c.nameJa));
  }
  const cityByName = new Map(cityRows.map((c) => [c.nameEn, c]));

  const diseaseRows = await ensureDiseases();

  // Locations clustered (so 300m heat radius shows visible hot spots)
  const locations: Array<{ id: string; cityId: string; lat: number; lng: number }> = [];
  let locIndex = 0;
  for (const c of cities) {
    const city = cityByName.get(c.nameEn)!;
    const clusterCenters = Array.from({ length: 5 }).map(() => jitterLatLng(c.center.lat, c.center.lng, 2500, rng));
    for (let cluster = 0; cluster < clusterCenters.length; cluster++) {
      for (let i = 0; i < 8; i++) {
        const p = jitterLatLng(clusterCenters[cluster]!.lat, clusterCenters[cluster]!.lng, 220, rng);
        const osmPlaceId = `uae-sample-${c.nameEn.toLowerCase().replace(/\s+/g, "-")}-${cluster}-${i}`;
        const osmDisplayName = `UAE Sample Location ${++locIndex}, ${c.nameEn}, UAE`;
        const loc = await prisma.location.create({
          data: {
            cityId: city.id,
            osmPlaceId,
            osmDisplayName,
            lat: p.lat,
            lng: p.lng
          }
        });
        locations.push({ id: loc.id, cityId: loc.cityId, lat: loc.lat, lng: loc.lng });
      }
    }
  }

  const subjects: ReportSubject[] = ["HUMAN", "ANIMAL", "BOTH"];
  const now = Date.now();
  const reportsToCreate = 500;

  for (let i = 0; i < reportsToCreate; i++) {
    const disease = rng.pick(diseaseRows);
    const loc = rng.pick(locations);
    const occurredAt = new Date(now - rng.int(0, 120) * 86400e3 - rng.int(0, 23) * 3600e3);
    const subject = rng.pick(subjects);

    const base = rng.int(1, 8);
    const spike = rng.next() < 0.15 ? rng.int(25, 70) : 0;
    const total = base + spike;

    const human = subject === "ANIMAL" ? 0 : rng.int(0, total);
    const animal = subject === "HUMAN" ? 0 : Math.max(0, total - human);

    await prisma.report.create({
      data: {
        diseaseTypeId: disease.id,
        locationId: loc.id,
        occurredAt,
        subject,
        humanAffectedCount: human,
        animalAffectedCount: animal,
        remarks: `[SAMPLE-UAE] Seeded UAE demo data #${i + 1}`,
        status: "PUBLISHED",
        isApproved: true,
        approvedAt: new Date(occurredAt.getTime() + 60 * 60 * 1000),
        approvedByUserId: admin.id,
        createdByUserId: admin.id
      }
    });
  }

  await prisma.setting.upsert({
    where: { key: "HEATMAP_RADIUS_M" },
    update: { valueJson: { meters: 300 } as never },
    create: { key: "HEATMAP_RADIUS_M", valueJson: { meters: 300 } as never }
  });

  // eslint-disable-next-line no-console
  console.log(
    `Seeded UAE sample data: areas=2, cities=${cityRows.length}, diseases=${diseaseRows.length}, locations=${locations.length}, reports=${reportsToCreate}`,
  );
}

main()
  .then(async () => prisma.$disconnect())
  .catch(async (e) => {
    // eslint-disable-next-line no-console
    console.error(e);
    await prisma.$disconnect();
    process.exit(1);
  });

