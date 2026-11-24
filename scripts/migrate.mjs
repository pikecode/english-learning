import { Pool } from "pg";
import { getMigrations } from "better-auth/db/migration";
import { createAuthOptions } from "../auth-options.mjs";
import { readFileSync, writeFileSync, existsSync } from "node:fs";
if (existsSync(".env.local")) process.loadEnvFile(".env.local");
const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  connectionTimeoutMillis: 5000,
});
try {
  await pool.query(
    readFileSync(
      new URL("../db/migrations/001_learning_backups.sql", import.meta.url),
      "utf8",
    ),
  );
  const authMigration = await getMigrations(createAuthOptions(pool));
  const generated = new URL(
    "../db/migrations/002_auth_generated.sql",
    import.meta.url,
  );
  if (!existsSync(generated))
    writeFileSync(generated, await authMigration.compileMigrations());
  await authMigration.runMigrations();
  console.log("数据库与账号结构迁移完成");
} finally {
  await pool.end();
}
