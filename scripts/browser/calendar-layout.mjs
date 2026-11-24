import assert from "node:assert/strict";
import { chromium } from "playwright";
import path from "node:path";
const browser = await chromium.launch({
  channel: process.env.PLAYWRIGHT_CHANNEL || "chrome",
  headless: true,
});
try {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
  await page.goto(process.env.TEST_BASE_URL || "http://localhost:3100");
  await page.getByRole("button", { name: "我的进步", exact: true }).click();
  await page.getByLabel("查找知识点", { exact: true }).fill("上半年月份");
  await page
    .locator(".map article")
    .filter({
      has: page.getByRole("heading", { name: "上半年月份", exact: true }),
    })
    .getByRole("button", { name: "开始学习", exact: true })
    .click();
  await page
    .getByRole("heading", { name: "上半年月份", exact: true })
    .waitFor();
  const help = page.locator("details.question-understanding");
  assert.equal(await help.getAttribute("open"), null);
  assert.equal(
    await page.getByText("冬季旅行在一月。", { exact: true }).isVisible(),
    true,
  );
  await page.evaluate(() => document.fonts.ready);
  const firstChoice = await page
    .getByLabel("January", { exact: true })
    .boundingBox();
  assert.ok(
    firstChoice.y + firstChoice.height <= 844,
    "390px手机首屏可见首个选择控件",
  );
  await page.screenshot({
    path: path.resolve("tmp/browser/calendar-mobile-after.png"),
    fullPage: true,
  });
  await help.locator("summary").click();
  await page
    .locator(".question-word-list dt")
    .first()
    .waitFor({ state: "visible" });
  await page.getByLabel("January", { exact: true }).check();
  await page.getByRole("button", { name: "确认答案", exact: true }).click();
  await page.getByRole("button", { name: "继续下一题", exact: true }).click();
  assert.equal(await help.getAttribute("open"), null);
  await page.getByLabel("February", { exact: true }).check();
  await page.getByRole("button", { name: "确认答案", exact: true }).click();
  await page.getByRole("button", { name: "查看学习结果", exact: true }).click();
  await page
    .getByText(
      "这次借助帮助完成，学习足迹已保存。再独立通过检查，就能提高巩固阶段。",
      { exact: true },
    )
    .waitFor();
  const data = await page.evaluate(() =>
    JSON.parse(localStorage.getItem("english-learning-v1")),
  );
  const attempt = data.attempts.find(
    (item) => item.lessonId === "months-first-half",
  );
  assert.equal(attempt.hinted, true);
  assert.equal(attempt.correct, 2);
  assert.equal(data.progress["months-first-half"].level, 0);
  assert.equal(
    await page.evaluate(
      () => document.documentElement.scrollWidth > innerWidth,
    ),
    false,
  );
  console.log(
    "日历小课布局通过：中文默认显示、词义按需展开、下一题重置、辅助记录且不提高独立等级",
  );
} finally {
  await browser.close();
}
