import assert from 'node:assert/strict';
import fs from 'node:fs';
import { chromium } from 'playwright';
const { entries } = JSON.parse(fs.readFileSync(new URL('../../src/modules/learning/word-bank-content.json', import.meta.url), 'utf8'));
const browser = await chromium.launch({ channel: process.env.PLAYWRIGHT_CHANNEL || 'chrome' });
try {
  const page = await browser.newPage({ viewport: { width: 320, height: 740 } });
  await page.goto(process.env.TEST_BASE_URL || 'http://localhost:3100');
  const card = page.getByRole('region', { name: '先补单词' });
  for (const term of ['dictionary', 'scissors', 'reply', 'remind', 'practice', 'progress', 'succeed', 'organise', 'violin', 'design']) {
    const index = entries.findIndex(entry => entry.term === term), entry = entries[index];
    if (term === 'practice') await page.evaluate(() => localStorage.setItem('english-vocabulary-v1', JSON.stringify({ practise: { status: 'checked', at: new Date().toISOString(), level: 3 } })));
    await page.evaluate(ids => {
      const at = Date.now();
      localStorage.setItem('english-wordbank-v1', JSON.stringify({ version: 1, entries: Object.fromEntries(ids.map(id => [id, [at, at + 86400000, 0, 0, []]])), days: [] }));
      localStorage.setItem('english-wordbank-auto-audio-v1', 'on');
    }, entries.filter((item, position) => item.id !== entry.id && (position < index || item.foundation)).map(item => item.id));
    await page.reload();
    const lastAudio = page.waitForResponse(response => response.url().endsWith(`/audio/word-bank/${entry.id}/sentence-1.m4a`) && response.ok());
    await card.getByRole('button', { name: '开始词卡学习' }).click();
    await card.getByRole('heading', { name: term, exact: true }).waitFor();
    for (const sentence of entry.sentences) await card.getByText(sentence.zh, { exact: true }).waitFor();
    if (entry.usageNote) await card.getByText(entry.usageNote, { exact: true }).waitFor();
    await lastAudio;
    const chunks = entry.sentences[0].chunks;
    if (chunks.length > 1) {
      await card.getByText('分块看懂', { exact: true }).first().click();
      for (const chunk of chunks) await card.locator(".lesson details[open]").getByText(`${chunk.en} · ${chunk.zh}`, { exact: true }).waitFor();
    }
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth), false);
    await card.getByRole('button', { name: '读一遍，继续' }).click();
    await card.getByText('已记录学过。隔天再独立检查，不急着记牢。', { exact: true }).or(card.getByRole('heading',{name:'这一轮完成了',exact:true})).first().waitFor();
    const evidence = await page.evaluate(id => JSON.parse(localStorage.getItem('english-wordbank-v1')).entries[id], entry.id);
    assert.equal(evidence[2], 0); assert.equal(evidence[3], 0);
    await card.getByRole('button', { name: /^(返回今日学习|今天先到这里)$/ }).click();
  }
  for (const [term, input, stage] of [
    ['dialogue', 'dialog', 2], ['organise', 'organize', 2],
    ['practice', 'practice', 2], ['practice', 'practise', 0],
    ['success', 'succeed', 0], ['succeed', 'success', 0],
    ['remind', 'remember', 0], ['scissors', 'scissor', 0],
  ]) {
    const entry = entries.find(entry => entry.term === term);
    await page.evaluate(id => {
      const at = Date.now() - 2 * 86400000;
      localStorage.setItem('english-wordbank-v1', JSON.stringify({ version: 1, entries: { [id]: [at, at + 86400000, 1, 1, []] }, days: [] }));
    }, entry.id);
    await page.reload(); await card.getByRole('button', { name: '开始词卡学习' }).click();
    await card.getByLabel('英语拼写', { exact: true }).fill(input);
    await card.getByRole('button', { name: '确认答案', exact: true }).click();
    await card.getByRole('button', { name: '继续下一个', exact: true }).waitFor();
    assert.equal(await page.evaluate(id => JSON.parse(localStorage.getItem('english-wordbank-v1')).entries[id][2], entry.id), stage, `${term}: ${input}`);
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth), false);
    await card.getByRole('button', { name: /^(返回今日学习|今天先到这里)$/ }).click();
  }
  await page.getByRole('button', { name: '我的进步', exact: true }).click();
  const progress = page.getByRole('region', { name: '词卡学习进度' });
  await progress.getByText('看看每个词到了哪一步', { exact: true }).click();
  for (const [group, count] of [['学习材料与校园', 20], ['语言与交流方法', 20], ['计划与合作', 20], ['艺术与创造', 20]]) {
    await progress.getByLabel('词卡主题', { exact: true }).selectOption(group);
    assert.equal(await progress.locator('.word-bank-progress-list > li').count(), count);
  }
  await progress.getByLabel('词卡主题', { exact: true }).selectOption('计划与合作');
  await progress.getByLabel('查找单词或词义', { exact: true }).fill('团队合作');
  assert.equal(await progress.locator('.word-bank-progress-list > li').count(), 1);
  await progress.getByText('teamwork', { exact: true }).waitFor();
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth), false);
  fs.mkdirSync('tmp/browser', { recursive: true });
  await page.screenshot({ path: 'tmp/browser/word-bank-school-art-320.png', fullPage: true });
  console.log('学习合作艺术词卡通过：十词自动音频与分块、用法说明、来源变体、practice词性、success/succeed与remind/remember区分、scissors复数、四主题筛选和中文查询、320px布局。');
} finally { await browser.close(); }
