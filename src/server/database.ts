import { Pool } from "pg";
const globalDatabase = globalThis as unknown as { learningPool?: Pool };
export function database() {
  if (!process.env.DATABASE_URL) throw new Error("DATABASE_URL is required");
  if (!globalDatabase.learningPool)
    globalDatabase.learningPool = new Pool({
      connectionString: process.env.DATABASE_URL,
      max: 5,
      connectionTimeoutMillis: 3000,
    });
  return globalDatabase.learningPool;
}
