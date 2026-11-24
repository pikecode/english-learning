import { readFileSync, writeFileSync, existsSync, chmodSync } from "node:fs";
import { randomBytes } from "node:crypto";
const envFile = new URL("../.env.local", import.meta.url);
let contents = existsSync(envFile)
  ? readFileSync(envFile, "utf8")
  : "DATABASE_URL=postgresql://english:english@localhost:5432/english_learning\n";
if (!/^BETTER_AUTH_SECRET=.+$/m.test(contents)) {
  contents = contents.replace(/^BETTER_AUTH_SECRET=.*\n?/m, "");
  if (!contents.endsWith("\n")) contents += "\n";
  contents += `BETTER_AUTH_SECRET=${randomBytes(48).toString("base64url")}\n`;
  writeFileSync(envFile, contents, { mode: 0o600 });
}
chmodSync(envFile, 0o600);
console.log("本地环境已准备，认证密钥保存在忽略的 .env.local 文件中。");
