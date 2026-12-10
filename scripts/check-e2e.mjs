import assert from "node:assert/strict";
import fs from "node:fs";
import net from "node:net";
import { spawn, spawnSync } from "node:child_process";

assert.ok(
  fs.existsSync(".next/BUILD_ID"),
  "Run `npm run build` before running `npm run check:e2e`",
);
fs.mkdirSync("tmp/browser", { recursive: true });

const listener = net.createServer();
await new Promise((resolve) => listener.listen(0, "127.0.0.1", resolve));
const port = listener.address().port;
await new Promise((resolve) => listener.close(resolve));

const logFd = fs.openSync("tmp/browser/e2e-server.log", "w");
const server = spawn(
  process.execPath,
  ["node_modules/next/dist/bin/next", "start", "--hostname", "127.0.0.1", "--port", String(port)],
  { stdio: ["ignore", logFd, logFd] },
);
const base = `http://127.0.0.1:${port}`;

try {
  for (let i = 0; ; i++) {
    if (server.exitCode !== null)
      throw new Error("Temporary production server exited; inspect tmp/browser/e2e-server.log");
    try {
      const response = await fetch(base);
      if (response.ok) break;
    } catch {}
    assert.ok(i < 100, "Temporary production server did not start");
    await new Promise((resolve) => setTimeout(resolve, 100));
  }

  const suites = [
    { args: ["scripts/browser/student-journey.mjs"], env: {} },
    { args: ["scripts/browser/student-prototype-states.mjs"], env: {} },
    { args: ["scripts/browser/notice-time-course.mjs"], env: {} },
    { args: ["scripts/browser/weak-review-and-shards.mjs"], env: {} },
    {
      args: [
        "--import",
        "./scripts/browser/lib/experience-fixture.mjs",
        "scripts/browser/passage-courses.mjs",
      ],
      env: { PASSAGE_COURSES: "rainy-day" },
    },
  ];

  for (const suite of suites) {
    const result = spawnSync(process.execPath, suite.args, {
      stdio: "inherit",
      env: { ...process.env, TEST_BASE_URL: base, ...suite.env },
    });
    assert.equal(result.status, 0, `Suite failed: ${suite.args.join(" ")}`);
  }
  console.log("核心 E2E 回归套件全部通过（5 项核心路径，含 Chrome/WebKit 与分片/薄弱项验收）。");
} finally {
  server.kill("SIGTERM");
  if (server.exitCode === null && server.signalCode === null) {
    await new Promise((resolve) => server.once("exit", resolve));
  }
  fs.closeSync(logFd);
}
