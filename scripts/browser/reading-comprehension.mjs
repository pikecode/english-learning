import assert from 'node:assert/strict';
import fs from 'node:fs';
import { chromium } from 'playwright';
const { texts } = JSON.parse(fs.readFileSync(new URL('../../src/modules/learning/reading-text-content.json', import.meta.url), 'utf8'));
const questions = texts.flatMap(text => text.questions.map(question => ({ ...question, text })));
const base = process.env.TEST_BASE_URL || 'http://localhost:3100';
if (!['localhost', '127.0.0.1', '[::1]'].includes(new URL(base).hostname)) throw Error('服务端备份验证仅允许本机地址');
const browser = await chromium.launch({ channel: process.env.PLAYWRIGHT_CHANNEL || 'chrome' });
try {
  const page = await browser.newPage({ viewport: { width: 320, height: 740 } });
  const errors = []; page.on('pageerror', error => errors.push(error.message));
  fs.mkdirSync('tmp/browser', { recursive: true });
  await page.goto(base);
  await page.evaluate(() => {
    const at = Date.now() - 10000;
    const previous = ['basketball-place', 'basketball-signup', 'reading-bring', 'thursday-activity'].map((taskId, index) => ({ id: `old-reading-${index}`, taskId, kind: 'reading', at: new Date(at + index).toISOString(), correct: true, assisted: false }));
    localStorage.setItem('english-skills-v1', JSON.stringify(previous));
  });
  await page.reload();
  const begin = async () => {
    await page.getByRole('button', { name: '能力训练', exact: true }).click();
    await page.locator('.cards article').filter({ has: page.getByRole('heading', { name: '图表与短文阅读', exact: true }) }).getByRole('button', { name: '开始训练', exact: true }).click();
  };
  await begin();
  let expected = 4;
  for (const [index, question] of questions.entries()) {
    await page.getByRole('heading', { name: question.text.title, exact: true }).waitFor();
    await page.getByRole('group', { name: question.question, exact: true }).waitFor();
    assert.equal(await page.locator('.reading-text ol > li').count(), question.text.sentences.length);
    assert.equal(await page.locator('.skills-section details.learning-help').getAttribute('open'), null, 'New question closes language help');
    for (const sentence of question.text.sentences) assert.equal(await page.getByText(sentence.zh, { exact: true }).isVisible(), false, 'Translation is available on demand');
    if (index === 1 || index === 12) {
      await page.getByText('看不懂，查看词义帮助', { exact: true }).click();
      await page.getByText(`问题：${question.translation}`, { exact: true }).waitFor();
      for (const sentence of question.text.sentences) await page.getByText(sentence.zh, { exact: true }).waitFor();
      for (const translation of question.choiceTranslations) await page.getByText(translation, { exact: true }).waitFor();
      await page.getByText('再按短语看懂', { exact: true }).click();
      for (const chunk of question.text.sentences[0].chunks) await page.locator('.reading-chunks').getByText(`${chunk.en} · ${chunk.zh}`, { exact: true }).waitFor();
      await page.getByText('看不懂，查看词义帮助', { exact: true }).click();
    }
    if (index === 0) {
      const helpBox = await page.getByText('看不懂，查看词义帮助', { exact: true }).boundingBox();
      assert.ok(helpBox && helpBox.y + helpBox.height <= 740, 'Weak readers should find language help on the first screen');
      await page.screenshot({ path: 'tmp/browser/reading-text-320.png', fullPage: true });
    }
    if(index===12){assert.equal(await page.locator('.reading-poster').count(),1);await page.screenshot({path:'tmp/browser/reading-poster-320.png',fullPage:true});}
    const chosen = index === 2 ? (question.answer + 1) % question.choices.length : question.answer;
    await page.getByRole('radio', { name: question.choices[chosen], exact: true }).check();
    if (index === 0) {
      await page.evaluate(() => {
        window.readingSetItem = Storage.prototype.setItem;
        Storage.prototype.setItem = function (key, value) { if (key === 'english-skills-v1') throw new DOMException('Full', 'QuotaExceededError'); return window.readingSetItem.call(this, key, value); };
      });
      await page.getByRole('button', { name: '检查阅读', exact: true }).click();
      await page.getByText('本次记录尚未保存，请重试；当前输入仍在本页。', { exact: true }).waitFor();
      assert.equal(await page.evaluate(() => JSON.parse(localStorage.getItem('english-skills-v1')).length), expected);
      assert.equal(await page.getByRole('radio', { name: question.choices[chosen], exact: true }).isChecked(), true);
      assert.equal(await page.locator('.reading-evidence').count(), 0, 'Unstored answer does not show success');
      await page.evaluate(() => { Storage.prototype.setItem = window.readingSetItem; });
    }
    await page.getByRole('button', { name: '检查阅读', exact: true }).click();
    expected++;
    await page.getByRole('heading', { name: index === 2 ? '回到原文，再核对一下依据' : question.success, exact: true }).waitFor();
    for (const evidence of question.evidence) await page.locator('.reading-evidence').getByText(question.text.sentences[evidence].en, { exact: true }).waitFor();
    let records = await page.evaluate(() => JSON.parse(localStorage.getItem('english-skills-v1')));
    assert.equal(records.length, expected); assert.equal(records.at(-1).taskId, question.id);
    assert.equal(records.at(-1).correct, index !== 2); assert.equal(records.at(-1).assisted, index === 1 || index === 12);
    if (index === 2) {
      await page.getByRole('button', { name: '再练这一题', exact: true }).click();
      await page.getByRole('group', { name: question.question, exact: true }).waitFor();
      assert.equal(await page.locator('.skills-section details.learning-help').getAttribute('open'), null);
      await page.getByRole('radio', { name: question.choices[question.answer], exact: true }).check();
      await page.getByRole('button', { name: '检查阅读', exact: true }).click(); expected++;
      await page.getByRole('heading', { name: question.success, exact: true }).waitFor();
      records = await page.evaluate(() => JSON.parse(localStorage.getItem('english-skills-v1')));
      assert.equal(records.length, expected); assert.equal(records.at(-1).taskId, question.id);
      assert.equal(records.at(-1).correct, true); assert.equal(records.at(-1).assisted, true, 'Correction is assisted even if help is closed');
    }
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth), false);
    if (index === 1) {
      await page.getByRole('button', { name: '回到能力训练', exact: true }).click();
      await page.getByRole('button', { name: '我的进步', exact: true }).click();
      await page.locator('.unified-history').getByText(/^本次答对 · 使用帮助 · /).waitFor();
      await begin();
    } else if (index + 1 < questions.length) {
      await page.getByRole('button', { name: '继续下一题', exact: true }).click();
      if (index === 2) {
        // A failed question plus correction creates two records but must not skip the next question.
        await page.getByRole('group', { name: questions[index + 1].question, exact: true }).waitFor();
        await page.reload(); await begin();
      }
    }
  }
  await page.getByRole('button', { name: '回到能力训练', exact: true }).click();
  const goals = page.getByRole('region', { name: '阅读练习目标' });
  for (const [label, attempted, total, correct] of [['定位信息', 7, 7, 7], ['概括主旨', 3, 3, 3], ['理解指代', 3, 3, 2], ['根据语境猜词', 1, 1, 1], ['根据依据推断', 3, 3, 2], ['整合多条信息', 8, 8, 7]]) {
    await goals.locator('li').filter({ hasText: label }).getByText(`已练 ${attempted} / ${total} · 未看帮助答对 ${correct}`, { exact: true }).waitFor();
  }
  const raw = await page.evaluate(() => localStorage.getItem('english-skills-v1'));
  const records = JSON.parse(raw); assert.equal(records.length, expected); assert.equal(new Set(records.map(record => record.id)).size, records.length);
  const current = await (await page.request.get(`${base}/api/learning-backup`)).json();
  const saved = await page.request.put(`${base}/api/learning-backup`, { headers: { Origin: new URL(base).origin }, data: { revision: current.revision, expectedScope: current.scope, data: { 'english-skills-v1': raw } } });
  assert.ok(saved.ok(), await saved.text());
  const restored = await (await page.request.get(`${base}/api/learning-backup`)).json();
  assert.deepEqual(JSON.parse(restored.data['english-skills-v1']), records);
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth), false);
  assert.deepEqual(errors, []);
  fs.mkdirSync('tmp/browser', { recursive: true });
  await page.screenshot({ path: 'tmp/browser/reading-goals-320.png', fullPage: true });
  console.log('短文选择阅读通过：七篇二十一题、原文依据、按需句意/短语/选项帮助、辅助状态、错误重练不跳题、刷新续未做题、保存失败重试、六目标去重进度、服务端备份与320px布局。');
} finally { await browser.close(); }
