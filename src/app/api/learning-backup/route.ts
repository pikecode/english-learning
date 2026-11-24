import { randomBytes, createHash } from "node:crypto";
import { cookies, headers } from "next/headers";
import { auth } from "../../../server/auth";
import { database } from "../../../server/database";
import { parseSnapshot } from "../../../modules/storage/backup";
export const runtime = "nodejs";
const cookieName = "english-learning-session";
async function sessionHash() {
  const account = await auth.api.getSession({ headers: await headers() });
  if (account?.user)
    return {
      scope: createHash("sha256")
        .update(`account:${account.user.id}`)
        .digest("hex"),
      accountId: account.user.id,
    };
  const jar = await cookies();
  let session = jar.get(cookieName)?.value;
  if (!session || !/^[a-f0-9]{64}$/.test(session)) {
    session = randomBytes(32).toString("hex");
    jar.set(cookieName, session, {
      httpOnly: true,
      sameSite: "strict",
      secure: process.env.NODE_ENV === "production",
      path: "/",
      maxAge: 31536000,
    });
  }
  return {
    scope: createHash("sha256").update(session).digest("hex"),
    accountId: null,
  };
}
export async function GET() {
  try {
    const { scope: hash, accountId } = await sessionHash();
    const result = await database().query(
      "SELECT revision, snapshot, updated_at FROM learning_backups WHERE session_hash = $1",
      [hash],
    );
    const row = result.rows[0];
    return Response.json(
      row
        ? {
            scope: hash,
            accountId,
            revision: row.revision,
            data: row.snapshot,
            updatedAt: row.updated_at,
          }
        : { scope: hash, accountId, revision: 0, data: null, updatedAt: null },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch {
    return Response.json(
      { error: "备份服务暂时不可用，本地学习不受影响。" },
      { status: 503 },
    );
  }
}
export async function PUT(request: Request) {
  const origin = request.headers.get("origin");
  const host = request.headers.get("host");
  let sameOrigin = false;
  try {
    const originUrl = new URL(origin ?? "");
    sameOrigin =
      originUrl.origin === origin &&
      originUrl.host.toLowerCase() === host?.toLowerCase() &&
      ["http:", "https:"].includes(originUrl.protocol);
  } catch {
    sameOrigin = false;
  }
  if (!sameOrigin)
    return Response.json({ error: "请求来源不匹配" }, { status: 403 });
  if (!request.headers.get("content-type")?.startsWith("application/json"))
    return Response.json({ error: "请使用 JSON 数据" }, { status: 415 });
  try {
    const reader = request.body?.getReader();
    if (!reader) return Response.json({ error: "缺少数据" }, { status: 400 });
    let size = 0;
    const chunks: Uint8Array[] = [];
    while (true) {
      const chunk = await reader.read();
      if (chunk.done) break;
      size += chunk.value.byteLength;
      if (size > 2000000) {
        await reader.cancel();
        return Response.json({ error: "备份超过大小限制" }, { status: 413 });
      }
      chunks.push(chunk.value);
    }
    let input;
    try {
      input = JSON.parse(Buffer.concat(chunks).toString("utf8"));
    } catch {
      return Response.json({ error: "数据格式无效" }, { status: 400 });
    }
    const snapshot = parseSnapshot(input?.data);
    if (!snapshot || !Number.isInteger(input.revision) || input.revision < 0)
      return Response.json({ error: "备份格式无效" }, { status: 400 });
    const { scope: hash, accountId } = await sessionHash();
    if (input.expectedScope !== undefined && input.expectedScope !== hash)
      return Response.json(
        { error: "登录状态发生变化，请重新检查备份。" },
        { status: 409 },
      );
    const result =
      input.revision === 0
        ? await database().query(
            "INSERT INTO learning_backups(session_hash, snapshot) VALUES ($1,$2) ON CONFLICT DO NOTHING RETURNING revision,updated_at",
            [hash, JSON.stringify(snapshot)],
          )
        : await database().query(
            "UPDATE learning_backups SET snapshot=$1,revision=revision+1,updated_at=now() WHERE session_hash=$2 AND revision=$3 RETURNING revision,updated_at",
            [JSON.stringify(snapshot), hash, input.revision],
          );
    if (!result.rowCount)
      return Response.json(
        { error: "备份已被另一页面更新，请重新检查备份。" },
        { status: 409 },
      );
    return Response.json({
      revision: result.rows[0].revision,
      updatedAt: result.rows[0].updated_at,
    });
  } catch {
    return Response.json(
      { error: "备份服务暂时不可用，本地记录仍然保留。" },
      { status: 503 },
    );
  }
}
