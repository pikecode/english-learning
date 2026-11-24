import assert from "node:assert/strict";
import { chromium } from "playwright";
import path from "node:path";
const browser = await chromium.launch({
  channel: process.env.PLAYWRIGHT_CHANNEL || "chrome",
  headless: true,
});
try {
  const page = await browser.newPage({ viewport: { width: 320, height: 740 } });
  await page.goto(process.env.TEST_BASE_URL || "http://localhost:3100");
  await page.getByText("查看短文和学习记录", { exact: true }).click();
  await page
    .locator(".passage-grid article")
    .filter({
      has: page.getByRole("heading", { name: "加入学校球队", exact: true }),
    })
    .getByRole("button", { name: "学习这篇", exact: true })
    .click();
  await page.getByRole("heading", { name: "I", exact: true }).waitFor();
  assert.equal(
    await page.evaluate(() => localStorage.getItem("english-vocabulary-v1")),
    null,
  );
  assert.equal(
    await page
      .getByRole("button", { name: "还不认识，先学这个词", exact: true })
      .count(),
    0,
  );
  const main = page.getByRole("button", { name: "读一遍，继续", exact: true });
  const rect = await main.boundingBox();
  assert.ok(rect.y + rect.height <= 740);
  await page.screenshot({
    path: path.resolve("tmp/browser/low-friction-vocabulary-mobile.png"),
  });
  await main.click();
  await page.getByRole("heading", { name: "like", exact: true }).waitFor();
  let saved = await page.evaluate(() =>
    JSON.parse(localStorage.getItem("english-vocabulary-v1")),
  );
  assert.equal(saved.i.status, "learning");
  const firstDue = saved.i.dueAt;
  await page.reload();
  await page.getByRole("button", { name: "接着上次学", exact: true }).click();
  await page.getByRole("heading", { name: "like", exact: true }).waitFor();
  await page
    .getByRole("button", { name: "这个词我已认识，先继续", exact: true })
    .click();
  await page
    .getByRole("heading", { name: "basketball", exact: true })
    .waitFor();
  await page.getByRole("button", { name: "读一遍，继续", exact: true }).click();
  await page
    .getByRole("button", { name: "我读完了，试着回忆", exact: true })
    .click();
  await page
    .getByRole("button", { name: "我说完了，试着背诵", exact: true })
    .click();
  await page
    .getByRole("button", { name: "我背完了，学习下一句", exact: true })
    .click();
  await page.getByRole("heading", { name: "want", exact: true }).waitFor();
  const resumedCursor = await page.evaluate(() =>
    JSON.parse(localStorage.getItem("english-passage-cursor")),
  );
  assert.ok(resumedCursor.introducedWords.includes("i"));
  assert.ok(!resumedCursor.introducedWords.includes("want"));
  await page.getByRole("button", { name: "结束本次学习", exact: true }).click();
  saved = await page.evaluate(() =>
    JSON.parse(localStorage.getItem("english-vocabulary-v1")),
  );
  assert.equal(saved.i.dueAt, firstDue);
  assert.equal(saved.i.status, "learning");
  assert.equal(saved.like.status, "self-known");
  assert.equal(saved.want, undefined);
  // A previously self-reported word starts with an independent check, without revealing its meaning.
  await page.evaluate(() =>
    localStorage.setItem(
      "english-passage-cursor",
      JSON.stringify({
        passageId: "school-team",
        sentenceIndex: 0,
        stage: -1,
        wordIndex: 1,
        revealed: false,
        firstWord: false,
      }),
    ),
  );
  await page.reload();
  await page.getByRole("button", { name: "接着上次学", exact: true }).click();
  await page.getByRole("heading", { name: "like", exact: true }).waitFor();
  assert.equal(
    await page
      .getByRole("button", { name: "读一遍，继续", exact: true })
      .count(),
    0,
  );
  await page
    .getByRole("button", { name: "认识，检查一下", exact: true })
    .click();
  await page.getByRole("button", { name: "喜欢", exact: true }).click();
  await page.getByRole("heading", { name: "basketball", exact: true }).waitFor();
  saved = await page.evaluate(() =>
    JSON.parse(localStorage.getItem("english-vocabulary-v1")),
  );
  assert.equal(saved.like.status, "checked");
  assert.equal(saved.like.level, 0);
  // Wrong independent evidence returns to teaching and does not count as mastery.
  await page.evaluate(() => {
    const data = JSON.parse(localStorage.getItem("english-vocabulary-v1"));
    data.basketball.status = "self-known";
    localStorage.setItem("english-vocabulary-v1", JSON.stringify(data));
    localStorage.setItem(
      "english-passage-cursor",
      JSON.stringify({
        passageId: "school-team",
        sentenceIndex: 0,
        stage: -1,
        wordIndex: 2,
        revealed: false,
        firstWord: false,
      }),
    );
  });
  await page.reload();
  await page.getByRole("button", { name: "接着上次学", exact: true }).click();
  await page
    .getByRole("button", { name: "认识，检查一下", exact: true })
    .click();
  const options = page.locator(".word-check-choice");
  const meanings = await options.allTextContents();
  await options.nth(meanings.findIndex((value) => value !== "篮球")).click();
  await page
    .getByRole("button", { name: "读一遍，继续", exact: true })
    .waitFor();
  saved = await page.evaluate(() =>
    JSON.parse(localStorage.getItem("english-vocabulary-v1")),
  );
  assert.equal(saved.basketball.status, "learning");
  assert.equal(saved.basketball.level, 0);
  assert.equal(
    await page.evaluate(
      () => document.documentElement.scrollWidth > innerWidth,
    ),
    false,
  );
  console.log(
    "低基础词汇路径通过：一键先学、展示不记掌握、自评与检查区分、重复不推迟复习、刷新续学和答错回退",
  );
} finally {
  await browser.close();
}
