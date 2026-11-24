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
      viewport: { width: 390, height: 844 },
    });
    await page.goto(process.env.TEST_BASE_URL || "http://localhost:3100");
    await page.getByRole("button", { name: "我的进步", exact: true }).click();
    await page
      .getByRole("button", { name: "基础诊断 · 6 题", exact: true })
      .click();
    await page
      .getByRole("heading", { name: "名词单复数", exact: true })
      .waitFor();
    assert.equal(await page.locator(".question-understanding").count(), 0);
    await page
      .getByRole("button", { name: "这句看不懂，先认词", exact: true })
      .click();
    await page.getByText("先读懂题干", { exact: false }).waitFor();
    assert.ok((await page.locator(".question-word-list dt").count()) > 0);
    await page.locator("input[type=radio]").first().check();
    await page.getByRole("button", { name: "确认答案", exact: true }).click();
    await page.locator(".workspace .feedback").waitFor();
    const state = await page.evaluate(() =>
      JSON.parse(localStorage.getItem("english-learning-v1")),
    );
    assert.equal(state.attempts.at(-1).hinted, true);
    await page.waitForFunction(()=>JSON.parse(localStorage.getItem("english-grammar-session-v1")||"null")?.submitted === true);
    await page.reload();
    await page.getByRole("button", { name: "我的进步", exact: true }).click();
    await page
      .getByRole("button", { name: "继续上次专项 · 基础诊断", exact: true })
      .click();
    await page.getByText("先读懂题干", { exact: false }).waitFor();
    assert.equal(
      await page.evaluate(
        () => document.documentElement.scrollWidth > innerWidth,
      ),
      false,
    );
    await page.screenshot({
      path: path.resolve("tmp/browser/question-help-mobile.png"),
      fullPage: true,
    });
    console.log("题干理解通过：逐词释义、帮助标记、刷新恢复、手机布局");
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
