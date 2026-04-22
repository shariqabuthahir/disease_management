import { PrismaClient, ReportSubject } from "@prisma/client";

const prisma = new PrismaClient();

function makeRng(seed: number) {
  let state = seed >>> 0;
  return {
    next() {
      // LCG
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
  // Rough conversion: 1 deg lat ~ 111,320m. 1 deg lng ~ 111,320m * cos(lat)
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

async function upsertDisease(nameEn: string, nameJa: string) {
  return prisma.diseaseType.upsert({
    where: { nameEn },
    update: { nameJa, isActive: true },
    create: { nameEn, nameJa, isActive: true }
  });
}

async function main() {
  const seed = Number(process.env.SAMPLE_SEED ?? 20260419);
  const rng = makeRng(seed);

  const admin = await prisma.user.findUnique({ where: { email: "admin@example.com" } });
  if (!admin) throw new Error("Admin user not found. Run prisma:seed first.");

  // Cleanup only sample data
  await prisma.report.deleteMany({ where: { remarks: { startsWith: "[SAMPLE]" } } });
  await prisma.location.deleteMany({ where: { osmPlaceId: { startsWith: "sample-" } } });

  const kanto = await upsertArea("Kanto", "関東");
  const kansai = await upsertArea("Kansai", "関西");
  const hokkaido = await upsertArea("Hokkaido", "北海道");
  const kyushu = await upsertArea("Kyushu", "九州");
  const chubu = await upsertArea("Chubu", "中部");

  const cities = [
    {
      areaId: kanto.id,
      nameEn: "Tokyo",
      nameJa: "東京",
      center: { lat: 35.6895, lng: 139.6917 }
    },
    {
      areaId: kanto.id,
      nameEn: "Yokohama",
      nameJa: "横浜",
      center: { lat: 35.4437, lng: 139.638 }
    },
    {
      areaId: kansai.id,
      nameEn: "Osaka",
      nameJa: "大阪",
      center: { lat: 34.6937, lng: 135.5023 }
    },
    {
      areaId: kansai.id,
      nameEn: "Kyoto",
      nameJa: "京都",
      center: { lat: 35.0116, lng: 135.7681 }
    },
    {
      areaId: hokkaido.id,
      nameEn: "Sapporo",
      nameJa: "札幌",
      center: { lat: 43.0618, lng: 141.3545 }
    },
    {
      areaId: kyushu.id,
      nameEn: "Fukuoka",
      nameJa: "福岡",
      center: { lat: 33.5902, lng: 130.4017 }
    },
    {
      areaId: chubu.id,
      nameEn: "Nagoya",
      nameJa: "名古屋",
      center: { lat: 35.1815, lng: 136.9066 }
    }
  ] as const;

  const cityRows = [];
  for (const c of cities) {
    cityRows.push(await upsertCity(c.areaId, c.nameEn, c.nameJa));
  }
  const cityByName = new Map(cityRows.map((c) => [c.nameEn, c]));

  const diseaseRows = await Promise.all([
    upsertDisease("Influenza", "インフルエンザ"),
    upsertDisease("COVID-19", "新型コロナ"),
    upsertDisease("Dengue", "デング熱"),
    upsertDisease("Rabies", "狂犬病"),
    upsertDisease("Avian influenza", "鳥インフルエンザ"),
    upsertDisease("Foot-and-mouth disease", "口蹄疫")
  ]);

  // Locations clustered to show heatmap intensity within ~300m
  const locations: Array<{ id: string; cityId: string; lat: number; lng: number }> = [];
  let locIndex = 0;
  for (const c of cities) {
    const city = cityByName.get(c.nameEn)!;
    const clusterCenters = Array.from({ length: 3 }).map(() => jitterLatLng(c.center.lat, c.center.lng, 1500, rng));
    for (let cluster = 0; cluster < clusterCenters.length; cluster++) {
      for (let i = 0; i < 5; i++) {
        const p = jitterLatLng(clusterCenters[cluster]!.lat, clusterCenters[cluster]!.lng, 220, rng);
        const osmPlaceId = `sample-${c.nameEn.toLowerCase()}-${cluster}-${i}`;
        const osmDisplayName = `Sample Location ${++locIndex}, ${c.nameEn}, Japan`;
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
  const reportsToCreate = 120;

  for (let i = 0; i < reportsToCreate; i++) {
    const disease = rng.pick(diseaseRows);
    const loc = rng.pick(locations);
    const occurredAt = new Date(now - rng.int(0, 90) * 86400e3 - rng.int(0, 23) * 3600e3);
    const subject = rng.pick(subjects);

    // Make clusters visibly hotter
    const base = rng.int(1, 6);
    const spike = rng.next() < 0.12 ? rng.int(15, 40) : 0;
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
        remarks: `[SAMPLE] Seeded Japan demo data #${i + 1}`,
        status: "PUBLISHED",
        isApproved: true,
        approvedAt: new Date(occurredAt.getTime() + 60 * 60 * 1000),
        approvedByUserId: admin.id,
        createdByUserId: admin.id
      }
    });
  }

  // Ensure settings are set for demo
  await prisma.setting.upsert({
    where: { key: "HEATMAP_RADIUS_M" },
    update: { valueJson: { meters: 300 } as never },
    create: { key: "HEATMAP_RADIUS_M", valueJson: { meters: 300 } as never }
  });

  // eslint-disable-next-line no-console
  console.log(
    `Seeded sample Japan data: areas=${5}, cities=${cityRows.length}, diseases=${diseaseRows.length}, locations=${locations.length}, reports=${reportsToCreate}`,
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

