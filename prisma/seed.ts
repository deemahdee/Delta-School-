import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

async function main() {
  const count = await prisma.profile.count();
  if (count > 0) {
    console.log(`Profiles already exist (${count}); skipping seed.`);
    return;
  }
  await prisma.profile.createMany({
    data: [
      { name: "Ava", ageMonths: 60, avatar: "🦄" }, // ~5 years
      { name: "Leo", ageMonths: 36, avatar: "🐯" }, // ~3 years
    ],
  });
  console.log("Seeded two starter profiles: Ava (5) and Leo (3).");
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
