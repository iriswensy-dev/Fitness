// 生产环境启动前执行数据库迁移（不依赖 drizzle-kit）。
// 用法：DATABASE_URL=... node scripts/migrate.mjs [迁移目录]
import path from "node:path";
import { fileURLToPath } from "node:url";
import { drizzle } from "drizzle-orm/postgres-js";
import { migrate } from "drizzle-orm/postgres-js/migrator";
import postgres from "postgres";

const url = process.env.DATABASE_URL;
if (!url) {
  console.error("DATABASE_URL 未设置，跳过迁移");
  process.exit(1);
}

const here = path.dirname(fileURLToPath(import.meta.url));
const migrationsFolder = process.argv[2] ?? path.resolve(here, "../drizzle");
const sql = postgres(url, { max: 1, onnotice: () => {} });
try {
  await migrate(drizzle({ client: sql }), { migrationsFolder });
  console.log("数据库迁移完成");
} finally {
  await sql.end();
}
