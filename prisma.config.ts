import 'dotenv/config';
import * as path from 'node:path';
import { defineConfig } from 'prisma/config';

// Prisma 7 endi .env ni avtomatik yuklamaydi — shuning uchun yuqorida
// "dotenv/config" import qilingan. Datasource URL va seed shu yerda turadi.
export default defineConfig({
  schema: path.join('prisma', 'schema.prisma'),
  datasource: {
    url: process.env.DATABASE_URL,
  },
  migrations: {
    path: path.join('prisma', 'migrations'),
    seed: 'ts-node prisma/seed.ts',
  },
});
