import "server-only";
import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import * as schema from "./schema";

// 开发模式热更新时复用连接池。postgres() 不会立即连接，首次查询时才连。
const globalForDb = globalThis as unknown as { sql?: ReturnType<typeof postgres> };
const sql = (globalForDb.sql ??= postgres(process.env.DATABASE_URL ?? "", { max: 10 }));

export const db = drizzle({ client: sql, schema });
export { schema };
