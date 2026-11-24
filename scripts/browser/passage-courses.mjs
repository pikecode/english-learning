import assert from "node:assert/strict";
import fs from "node:fs";
import { chromium } from "playwright";
import path from "node:path";
const resource = JSON.parse(
  fs.readFileSync(
    new URL(
      "../../src/modules/learning/passage-expansion.json",
      import.meta.url,
    ),
    "utf8",
  ),
);
const selectedIds = process.env.PASSAGE_COURSES?.split(",").map(id => id.trim()).filter(Boolean);
const courses = selectedIds ? resource.passages.filter(course => selectedIds.includes(course.id)) : resource.passages;
if (selectedIds && (!selectedIds.length || new Set(selectedIds).size !== selectedIds.length || courses.length !== selectedIds.length)) throw Error("PASSAGE_COURSES includes empty, unknown or duplicate IDs");
const unfamiliar = new Set(courses.map(course => {
  const tokens = course.sentences[0].en.toLowerCase().match(/[a-z]+/g) ?? [];
  return course.words.find(word => tokens.includes(word.word.toLowerCase()))?.word.toLowerCase() ?? tokens.at(-1);
}));
const browser = await chromium.launch({
  channel: process.env.PLAYWRIGHT_CHANNEL || "chrome",
  headless: true,
});
let diagnosticPage;
try {
  const page = diagnosticPage = await browser.newPage({ viewport: { width: 390, height: 844 } });
  const errors = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await page.goto(process.env.TEST_BASE_URL || "http://localhost:3100");
  // Each selected course includes an unfamiliar word; repeated exposures stay learning evidence.
  const words = [
    ...new Set(
      resource.passages.flatMap((course) =>
        course.sentences.flatMap(
          (sentence) => sentence.en.toLowerCase().match(/[a-z]+/g) ?? [],
        ),
      ),
    ),
  ].filter((word) => !unfamiliar.has(word));
  await page.evaluate(
    (words) =>
      localStorage.setItem(
        "english-vocabulary-v1",
        JSON.stringify(
          Object.fromEntries(
            words.map((word) => [
              word,
              { status: "checked", at: new Date().toISOString() },
            ]),
          ),
        ),
      ),
    words,
  );
  await page.reload();
  for (const [courseIndex, course] of courses.entries()) {
    const list = page.getByText("查看短文和学习记录", { exact: true });
    await list.click();
    await page
      .locator(".passage-grid article")
      .filter({
        has: page.getByRole("heading", { name: course.title, exact: true }),
      })
      .getByRole("button", { name: "学习这篇", exact: true })
      .click();
    for (let index = 0; index < course.sentences.length; index++) {
      const teach = page.getByRole("button", { name: "读一遍，继续", exact: true });
      const listen = page.getByRole("button", { name: "我读完了，试着回忆", exact: true });
      await teach.or(listen).first().waitFor();
      let count = 0;
      while (await teach.isVisible()) {
        assert.ok(++count <= 40, "词汇先学应能继续至听读阶段");
        const word = (await page.locator(".word-preview h2").textContent()).toLowerCase();
        if (course.id === "rainy-day" && word === "rain") {
          const audio = page.waitForResponse(response => response.url().endsWith("/audio/rainy-day/word-0.m4a"));
          await page.getByRole("button", { name: "听发音", exact: true }).click();
          assert.ok((await audio).ok());
        }
        await teach.click();
        await page.waitForFunction(previous => document.querySelector(".word-preview h2")?.textContent?.toLowerCase() !== previous, word);
        await teach.or(listen).first().waitFor();
      }
      // Real generated audio must finish before the listening evidence is recorded.
      await page
        .getByRole("button", { name: "我读完了，试着回忆", exact: true })
        .click();
      await page
        .getByRole("button", { name: "我说完了，试着背诵", exact: true })
        .click();
      if (courseIndex === 0 && index === 0) {
        await page
          .getByRole("button", { name: "还不会，帮我拆开学", exact: true })
          .click();
        await page
          .getByRole("heading", { name: "先理解，再慢慢说", exact: true })
          .waitFor();
        await page.screenshot({
          path: path.resolve("tmp/browser/new-passage-help-mobile.png"),
        });
      }
      assert.equal(
        await page.evaluate(
          () => document.documentElement.scrollWidth > innerWidth,
        ),
        false,
      );
      await page
        .getByRole("button", {
          name: index === 3 ? "我背完了，试着换词" : "我背完了，学习下一句",
          exact: true,
        })
        .click();
      if (courseIndex === 0 && index === 0) {
        // A click starts the asynchronous database transaction; reload only after
        // the saved recall and next-sentence cursor have both been committed.
        await page.waitForFunction(id => {
          const saved = JSON.parse(localStorage.getItem("english-passages-v1") ?? "null");
          const cursor = JSON.parse(localStorage.getItem("english-passage-cursor") ?? "null");
          return saved?.progress?.[id]?.recalled?.["0"] === "hinted" && cursor?.passageId === id && cursor?.sentenceIndex === 1;
        }, course.id);
        await page.reload();
        await page
          .getByRole("button", { name: "接着上次学", exact: true })
          .click();
      }
    }
    await page
      .getByLabel("填入一个英文单词", { exact: true })
      .fill(course.transfer.answers[0]);
    await page.getByRole("button", { name: "检查表达", exact: true }).click();
    await page
      .getByRole("button", { name: "完成换词，检查理解", exact: true })
      .click();
    const check = resource.checks[course.id];
    await page.getByLabel(check.choices[check.answer], { exact: true }).check();
    await page.getByRole("button", { name: "检查答案", exact: true }).click();
    await page
      .getByRole("button", { name: "完成今天的学习", exact: true })
      .click();
    const saved = await page.evaluate(() =>
      JSON.parse(localStorage.getItem("english-passages-v1")),
    );
    assert.equal(saved.progress[course.id].listened.length, 4);
    assert.equal(saved.progress[course.id].followed.length, 4);
    assert.equal(saved.progress[course.id].transfer, true);
    assert.equal(
      saved.progress[course.id].recalled["0"],
      courseIndex === 0 ? "hinted" : "independent",
    );
  }
  const checks = await page.evaluate(() =>
    JSON.parse(localStorage.getItem("english-passage-checks")),
  );
  assert.equal(checks.length, courses.length);
  assert.ok(checks.every((item) => item.firstCorrect && item.id));
  const vocabulary = await page.evaluate(() =>
    JSON.parse(localStorage.getItem("english-vocabulary-v1")),
  );
  for (const word of unfamiliar) assert.equal(vocabulary[word].status, "learning");
  assert.equal(
    await page.evaluate(() => localStorage.getItem("english-passage-cursor")),
    null,
  );
  assert.deepEqual(errors, []);
  console.log(
    `短文课程通过：${courses.length}课真实音频、${courses.reduce((n, course) => n + course.sentences.length, 0)}句听读背诵、新词学习、提示证据、断点恢复、换词与理解记录`,
  );
} catch(error) {
  if(diagnosticPage) {
    await diagnosticPage.screenshot({path:'tmp/browser/passage-courses-failure.png',fullPage:true});
    fs.writeFileSync('tmp/browser/passage-courses-failure.json',JSON.stringify({text:await diagnosticPage.locator('body').innerText(),cursor:await diagnosticPage.evaluate(()=>localStorage.getItem('english-passage-cursor'))},null,2));
  }
  throw error;
} finally {
  await browser.close();
}
