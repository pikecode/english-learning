import assert from "node:assert/strict";
import { chromium } from "playwright";
const browser = await chromium.launch({
  channel: process.env.PLAYWRIGHT_CHANNEL || "chrome",
  headless: true,
});
try {
  const page = await browser.newPage({ viewport: { width: 320, height: 740 } });
  const errors = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await page.goto(process.env.TEST_BASE_URL || "http://localhost:3100");
  await page.getByRole("button", { name: "我的进步", exact: true }).click();
  const courses = [
    ["numerals", "基数词与序数词", ["sixth", "two"]],
    ["place-prepositions", "方位介词与空间关系", ["in", "under"]],
    ["gerunds", "动名词与常见搭配", ["reading", "doing"]],
    ["tag-questions", "反意疑问句基础", ["isn't she", "do you"]],
    ["double-objects", "双宾语与 to、for", ["to", "for"]],
    ["object-complements", "宾语补足语基础", ["happy", "clean"]],
    ["months-first-half", "上半年月份", ["January", "February"]],
    ["months-second-half", "下半年月份", ["July", "August"]],
    ["weekdays", "星期与活动安排", ["Monday", "Tuesday"]],
  ];
  for (const [id, title, answers] of courses) {
    await page.getByLabel("查找知识点", { exact: true }).fill(title);
    await page
      .locator(".map article")
      .filter({ has: page.getByRole("heading", { name: title, exact: true }) })
      .getByRole("button", { name: "开始学习", exact: true })
      .click();
    for (const [index, answer] of answers.entries()) {
      await page.getByRole("heading", { name: title, exact: true }).waitFor();
      assert.ok((await page.locator(".question-word-list dt").count()) > 0);
      assert.equal(
        await page.evaluate(
          () => document.documentElement.scrollWidth > innerWidth,
        ),
        false,
      );
      await page.getByLabel(answer, { exact: true }).check();
      await page.getByRole("button", { name: "确认答案", exact: true }).click();
      await page
        .getByRole("button", {
          name: index === 0 ? "继续下一题" : "查看学习结果",
          exact: true,
        })
        .click();
    }
    await page
      .getByRole("heading", { name: "这次练习全部答对", exact: true })
      .waitFor();
    const state = await page.evaluate(() =>
      JSON.parse(localStorage.getItem("english-learning-v1")),
    );
    assert.equal(state.progress[id].level, 1);
    assert.ok(Date.parse(state.progress[id].due) > Date.now());
    await page
      .getByRole("button", { name: "回到学习地图", exact: true })
      .click();
  }
  await page.reload();
  await page.getByRole("button", { name: "我的进步", exact: true }).click();
  const loaded = await page.evaluate(() =>
    JSON.parse(localStorage.getItem("english-learning-v1")),
  );
  assert.equal(loaded.attempts.length, courses.length);
  for (const [id] of courses) assert.equal(loaded.progress[id].level, 1);
  assert.deepEqual(errors, []);
  console.log(
    "基础课程通过：九课搜索、十八题学习提交、复习日期、刷新持久化及 320px 布局",
  );
} finally {
  await browser.close();
}
