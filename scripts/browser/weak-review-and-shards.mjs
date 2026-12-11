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
  // Verify weekly check-in strip and all-module launcher are directly visible on homepage
  const checkin = page.getByRole("region", { name: "本周学习打卡", exact: true });
  await checkin.waitFor();
  const quickModules = page.getByRole("region", { name: "今天还能练", exact: true });
  await quickModules.getByRole("button", { name: /背 5 个词卡/ }).waitFor();
  await quickModules.getByRole("button", { name: /词形转换/ }).waitFor();
  await quickModules.getByRole("button", { name: /整句改写/ }).waitFor();
  await quickModules.getByRole("button", { name: /听读一篇短文/ }).waitFor();
  await quickModules.getByRole("button", { name: /练 1 节语法课/ }).waitFor();
  await quickModules.getByRole("button", { name: /15 分钟小模考/ }).waitFor();
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth), false);

  // 1. Start sharded WordBankLearning via DailyPlan CTA & verify audio speed toggle
  await home.getByRole("button", { name: "开始学习", exact: true }).click();
  const wordCard = page.getByRole("region", { name: "先补单词", exact: true });
  await wordCard.getByRole("button", { name: "读一遍，继续", exact: true }).waitFor();
  assert.ok(shardRequests.length >= 1 && shardRequests.length <= 2, `Expected 1-2 shards, got ${shardRequests.length}`);
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth), false);
  const speedBtn = wordCard.getByRole("button", { name: /当前常速/ });
  await speedBtn.click();
  await wordCard.getByRole("button", { name: /当前慢速 0\.8 倍/ }).waitFor();
  assert.equal(await page.evaluate(() => localStorage.getItem("english-audio-speed-v1")), "0.8");

  for (let i = 0; i < 5; i++) {
    await wordCard.getByRole("button", { name: "读一遍，继续", exact: true }).click();
  }
  await wordCard.getByRole("heading", { name: "这一轮完成了", exact: true }).waitFor();
  // Verify instant Celebration Toast fires on unlocking 词汇破冰
  await page.locator(".celebration-toast").getByText(/词汇破冰/).waitFor();
  await page.locator(".celebration-ok-btn").click();
  // Exercise 30-second audio flash recap for the 5 learned words
  await wordCard.getByRole("button", { name: "30 秒听音快检 →", exact: true }).click();
  const flashRecap = wordCard.locator(".word-flash-recap");
  await flashRecap.waitFor();
  for (let i = 0; i < 5; i++) {
    await flashRecap.locator(".flash-choice-btn").first().click();
    await flashRecap.getByRole("button", { name: /下一个词|查看快检结果/ }).click();
  }
  await flashRecap.getByRole("heading", { name: /全对|听音快检完成/ }).waitFor();
  await wordCard.getByRole("button", { name: "今天先到这里", exact: true }).click();
  // Verify check-in lit today, daily quest 1 cleared, & Achievement Album unlocked 词汇破冰 + Rank Showcase
  await checkin.getByText(/今日已点亮/).waitFor();
  await checkin.getByText(/闯关 1\/3/).waitFor();
  await checkin.getByRole("button", { name: /图鉴 \d+\/10/ }).click();
  const album = page.getByRole("region", { name: "我的成就图鉴", exact: true });
  await album.waitFor();
  await album.getByText(/Lv\.\d+/).first().waitFor();
  await album.getByRole("heading", { name: "词汇破冰", exact: true }).waitFor();
  assert.equal(await album.locator(".album-card.is-unlocked, .album-card.is-independent").count() >= 1, true);
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth), false);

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

  // 3. Jump directly from WeakReviewHub into that weak grammar lesson & verify instant-choice + Q2 rule collapse
  await grammarBtn.click();
  const grammar = page.locator(".grammar-workspace");
  await grammar.locator("input[type=radio]").first().waitFor();
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth), false);
  await grammar.getByLabel("点选即提交", { exact: true }).check();
  await grammar.locator("input[type=radio]").first().click();
  await grammar.getByRole("button", { name: "继续下一题", exact: true }).waitFor();
  await grammar.getByRole("button", { name: "继续下一题", exact: true }).click();
  await grammar.locator(".lesson-position").filter({ hasText: /2 \// }).waitFor();
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth), false);

  // 4. Test due word-bank review + verify instant-choice synced across modules
  await page.getByRole("button", { name: "返回学习地图", exact: true }).click();
  await page.evaluate(() => {
    const bank = JSON.parse(localStorage.getItem("english-wordbank-v1"));
    const firstId = Object.keys(bank.entries)[0];
    bank.entries[firstId][1] = Date.now() - 60000;
    localStorage.setItem("english-wordbank-v1", JSON.stringify(bank));
    window.dispatchEvent(new Event("english-learning-change"));
  });
  await hub.getByRole("button", { name: /词卡巩固/ }).click();
  assert.equal(await wordCard.getByLabel("点选即提交", { exact: true }).isChecked(), true, "instant-choice should sync from grammar to word-bank");
  await wordCard.locator(".word-choice-list input[type=radio]").first().click();
  await wordCard.getByRole("button", { name: /继续下一个|完成这一轮/ }).waitFor();
  await wordCard.getByRole("button", { name: "返回今日学习", exact: true }).click();

  // 5. Verify WordBankProgress loads catalog.json on demand only when expanded
  await page
    .getByRole("navigation", { name: "学习主导航" })
    .getByRole("button", { name: "我的进步", exact: true })
    .click();
  await page.getByText("查看专项记录与复习", { exact: true }).click();
  const progressSection = page.getByRole("region", { name: "词卡学习进度", exact: true });
  await progressSection.waitFor();
  assert.equal(shardRequests.includes("/data/word-bank/catalog.json"), false, "catalog.json should not load before expanding word list");
  await progressSection.getByText("看看每个词到了哪一步", { exact: true }).click();
  await progressSection.getByRole("status").filter({ hasText: /显示 \d+ \/ 1619 个词卡/ }).waitFor();
  assert.equal(shardRequests.includes("/data/word-bank/catalog.json"), true, "catalog.json should load on demand when expanding word list");
  // 6. Verify weekly parent report & 15-minute mini-mock flow
  const report = page.getByRole("region", { name: "本周学习简报", exact: true });
  await report.waitFor();
  await report.getByRole("button", { name: "做一次 15 分钟阶段小模考 →", exact: true }).click();
  const mock = page.getByRole("region", { name: "初三基础闯关小模考", exact: true });
  await mock.getByRole("heading", { name: "初一打底关", exact: true }).waitFor();
  await mock.getByRole("button", { name: "开始本关测验", exact: true }).first().click();
  await mock.locator(".mock-choices input[type=radio]").first().click();
  await mock.getByRole("button", { name: /交卷看诊断/ }).click();
  await mock.getByRole("heading", { name: /本次得分：\d+ \/ 10 题/ }).waitFor();
  // Verify dynamic fresh paper generation on round 2
  await mock.getByRole("button", { name: "换一套新卷再战", exact: true }).click();
  await mock.getByText(/第 2 套新卷/).waitFor();
  await mock.getByRole("button", { name: "返回今日学习", exact: true }).click();
  // 7. Verify both Activity-First micro-games: Word Forge & Notice Inspector
  await quickModules.getByRole("button", { name: /词形拼装工坊/ }).click();
  const forge = page.getByRole("region", { name: "词形拼装工坊", exact: true });
  await forge.getByRole("heading", { name: "词形拼装工坊", exact: true }).waitFor();
  await forge.getByRole("button", { name: "接 5 张单开工", exact: true }).first().click();
  await forge.locator(".forge-part-btn").first().click();
  await forge.locator(".forge-consequence").waitFor();
  await forge.getByRole("button", { name: "返回今日学习", exact: true }).click();
  await quickModules.getByRole("button", { name: /校园情报核对官/ }).click();
  const inspector = page.getByRole("region", { name: "校园情报核对官", exact: true });
  await inspector.getByRole("heading", { name: "校园情报核对官", exact: true }).waitFor();
  await inspector.getByRole("button", { name: "接手本案 →", exact: true }).first().click();
  await inspector.getByRole("button", { name: "有破绽！拍桌纠错", exact: true }).click();
  await inspector.locator(".flash-choice-btn").first().click();
  await inspector.locator(".forge-consequence").waitFor();
  await inspector.getByRole("button", { name: "返回今日学习", exact: true }).click();
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth), false);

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
        audioSpeedTogglePersisted: true,
        catalogLoadedOnDemand: true,
        weakHubLaunch: true,
        instantChoiceSubmit: true,
        mobile320NoOverflow: true,
      },
      null,
      2,
    ),
  );
  console.log(
    `分片词卡与薄弱项巩固通过：仅加载 ${shardRequests.filter((p) => p.includes("chunk-")).length} 个分片、目录按需加载、慢速 0.8× 持久化、一触即提交、薄弱项一键直达重练、320px 无横向溢出。`,
  );
  await context.close();
} finally {
  await browser.close();
}
