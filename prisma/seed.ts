import 'dotenv/config';
import { PrismaClient } from '@prisma/client';
import { PrismaPg } from '@prisma/adapter-pg';
import { DEFAULT_TARIFFS } from '../src/tariffs/tariff-keys';

const prisma = new PrismaClient({
  adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL }),
});

async function main() {
  console.log('🌱 Seed boshlandi...');

  // Tariff koeffitsientlari
  for (const tariff of DEFAULT_TARIFFS) {
    await prisma.tariffRate.upsert({
      where: { key: tariff.key },
      update: { value: tariff.value, description: tariff.description },
      create: tariff,
    });
  }
  console.log(`✅ ${DEFAULT_TARIFFS.length} ta tariff koeffitsienti yuklandi`);

  console.log('🌱 Seed tugadi.');
}

main()
  .catch((e) => {
    console.error('❌ Seed xatosi:', e);
    process.exit(1);
  })
  .finally(() => {
    void prisma.$disconnect();
  });
