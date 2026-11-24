import assert from "node:assert/strict";
import { chromium } from "playwright";
import path from "node:path";

await (async () => {
  const browser = await chromium.launch({
    channel: process.env.PLAYWRIGHT_CHANNEL || "chrome",
    headless: true,
  });
  try {
    const page = await browser.newPage({
      viewport: { width: 320, height: 740 },
    });
    await page.goto(process.env.TEST_BASE_URL || "http://localhost:3100");
    await page.getByRole("button", { name: "能力训练", exact: true }).click();
    await page
      .locator("article")
      .filter({ hasText: "图表与短文阅读" })
      .getByRole("button", { name: "开始训练" })
      .click();
    await page.getByText("看不懂，查看词义帮助", { exact: true }).click();
    await page.getByText("最迟在星期一报名", { exact: false }).waitFor();
    await page.getByLabel("School playground", { exact: true }).check();
    await page.getByRole("button", { name: "检查阅读", exact: true }).click();
    await page.getByRole("button", { name: "再练一次", exact: true }).click();
    assert.equal(
      await page
        .locator(".skills-section details.learning-help")
        .getAttribute("open"),
      null,
    );
    await page.getByLabel("Monday", { exact: true }).check();
    await page.getByRole("button", { name: "检查阅读", exact: true }).click();
    await page.getByRole("button", { name: "再练一次", exact: true }).waitFor();
    let data = await page.evaluate(() =>
      JSON.parse(localStorage.getItem("english-skills-v1")),
    );
    assert.equal(data[0].assisted, true);
    assert.equal(data[1].assisted, false);
    await page
      .getByRole("button", { name: "回到能力训练", exact: true })
      .click();
    await page
      .locator("article")
      .filter({ hasText: "英文消息写作" })
      .getByRole("button", { name: "开始训练" })
      .click();
    await page.getByText("需要帮助，看看句子支架", { exact: true }).click();
    await page
      .getByText("我推荐……（先说推荐的活动）", { exact: true })
      .waitFor();
    await page
      .getByLabel("我的英文消息", { exact: true })
      .fill("Hi Alex, I recommend the reading club.");
    await page.getByRole("button", { name: "保存这一版", exact: true }).click();
    await page.getByRole("heading", { name: "这一版留下来了", exact: true }).waitFor();
    data = await page.evaluate(() =>
      JSON.parse(localStorage.getItem("english-skills-v1")),
    );
    assert.equal(data.at(-1).assisted, true);
    assert.equal(
      await page.evaluate(
        () => document.documentElement.scrollWidth > innerWidth,
      ),
      false,
    );
    await page.screenshot({
      path: path.resolve("tmp/browser/skills-help-mobile.png"),
      fullPage: true,
    });
    console.log(
      "能力理解帮助通过：完整表格中文、下一轮关闭帮助并重置辅助标记、双语写作支架、320px 无溢出",
    );
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
