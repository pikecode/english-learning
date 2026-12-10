import assert from "node:assert/strict";
import fs from "node:fs";
import { chromium } from "playwright";

const base = process.env.TEST_BASE_URL || "http://localhost:3100";
const browser = await chromium.launch({ channel: process.env.PLAYWRIGHT_CHANNEL || "chrome" });
try {
  const context = await browser.newContext({ viewport: { width: 320, height: 844 } });
  await context.route("**/api/auth/get-session", (r) => r.fulfill({ json: null }));
  await context.addInitScript(() => {
    sessionStorage.setItem("english-entry-experience-v1", "yes");
    if (!localStorage.getItem("english-learning-route-v1:guest")) {
      localStorage.setItem(
        "english-learning-route-v1:guest",
        JSON.stringify({ version: 1, focus: "vocabulary", lessonId: null }),
      );
    }
  });
  const page = await context.newPage();
  const errors = [];
  const shardRequests = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("request", (req) => {
    const pathname = new URL(req.url()).pathname;
    if (pathname.startsWith("/data/word-bank/")) shardRequests.push(pathname);
  });

  await page.goto(base);
  const home = page.getByRole("region", { name: "每日安排", exact: true });
  await home.getByRole("heading", { name: "认读与复习单词", exact: true }).waitFor();
  assert.equal(shardRequests.length, 0, "Homepage must not fetch word-bank shards before starting");

  // 1. Start sharded WordBankLearning via DailyPlan CTA
  await home.getByRole("button", { name: "开始学习", exact: true }).click();
  const wordCard = page.getByRole("region", { name: "先补单词", exact: true });
  await wordCard.getByRole("button", { name: "读一遍，继续", exact: true }).waitFor();
  assert.ok(shardRequests.length >= 1 && shardRequests.length <= 2, `Expected 1-2 shards, got ${shardRequests.length}`);
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth), false);

  for (let i = 0; i < 5; i++) {
    await wordCard.getByRole("button", { name: "读一遍，继续", exact: true }).click();
  }
  await wordCard.getByRole("heading", { name: "这一轮完成了", exact: true }).waitFor();
  await wordCard.getByRole("button", { name: "今天先到这里", exact: true }).click();

  // 2. Seed a weak grammar record and verify WeakReviewHub in 我的进步
  await page.evaluate(() => {
    localStorage.setItem(
      "english-learning-v1",
      JSON.stringify({
        version: 1,
        attempts: [
          {
            id: "weak-test-1",
            lessonId: "be-verbs",
            mode: "practice",
            correct: 1,
            total: 2,
            hinted: true,
            at: new Date(Date.now() - 3600000).toISOString(),
          },
        ],
        progress: {
          "be-verbs": { level: 0, due: new Date(Date.now() - 1000).toISOString() },
        },
      }),
    );
    window.dispatchEvent(new Event("english-learning-change"));
  });

  await page
    .getByRole("navigation", { name: "学习主导航" })
    .getByRole("button", { name: "我的进步", exact: true })
    .click();
  const hub = page.getByRole("region", { name: "薄弱项一键巩固", exact: true });
  await hub.waitFor();
  await hub.getByRole("button", { name: /词卡巩固/ }).waitFor();
  const grammarBtn = hub.getByRole("button", { name: /语法 · / }).first();
  await grammarBtn.waitFor();
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth), false);

  // 3. Jump directly from WeakReviewHub into that weak grammar lesson
  await grammarBtn.click();
  await page.locator(".grammar-workspace input[type=radio]").first().waitFor();
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth), false);

  // 4. Test due word-bank review + instant-choice one-tap toggle
  await page.getByRole("button", { name: "返回学习地图", exact: true }).click();
  await page.evaluate(() => {
    const bank = JSON.parse(localStorage.getItem("english-wordbank-v1"));
    const firstId = Object.keys(bank.entries)[0];
    bank.entries[firstId][1] = Date.now() - 60000;
    localStorage.setItem("english-wordbank-v1", JSON.stringify(bank));
    window.dispatchEvent(new Event("english-learning-change"));
  });
  await hub.getByRole("button", { name: /词卡巩固/ }).click();
  await wordCard.getByLabel("点选即提交", { exact: true }).check();
  await wordCard.locator(".word-choice-list input[type=radio]").first().click();
  await wordCard.getByRole("button", { name: /继续下一个|完成这一轮/ }).waitFor();

  assert.deepEqual(errors, []);
  fs.mkdirSync("tmp/browser", { recursive: true });
  fs.writeFileSync(
    "tmp/browser/weak-review-and-shards-result.json",
    JSON.stringify(
      {
        status: "passed",
        base,
        at: new Date().toISOString(),
        shardsLoaded: shardRequests,
        weakHubLaunch: true,
        instantChoiceSubmit: true,
        mobile320NoOverflow: true,
      },
      null,
      2,
    ),
  );
  console.log(
    `分片词卡与薄弱项巩固通过：仅加载 ${shardRequests.length} 个分片、一触即提交、薄弱项一键直达重练、320px 无横向溢出。`,
  );
  await context.close();
} finally {
  await browser.close();
}
