import assert from 'node:assert/strict';
import fs from 'node:fs';
import { chromium } from 'playwright';
const { entries } = JSON.parse(fs.readFileSync(new URL('../../src/modules/learning/word-bank-content.json', import.meta.url), 'utf8'));
const fresh = entries.filter(entry => entry.foundation).slice(0, 6);
const browser = await chromium.launch({ channel: process.env.PLAYWRIGHT_CHANNEL || 'chrome' });
const base = process.env.TEST_BASE_URL || 'http://localhost:3100';
try {
  const page = await browser.newPage({ viewport: { width: 320, height: 740 } });
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.addInitScript(() => {
    const NativeAudio = window.Audio;
    window.wordAudioElements = [];
    window.Audio = function (...args) { const audio = new NativeAudio(...args); window.wordAudioElements.push(audio); return audio; };
    window.Audio.prototype = NativeAudio.prototype;
  });
  await page.goto(base);
  const card = page.getByRole('region', { name: '先补单词' });
  const toggle = card.getByRole('switch', { name: '新词自动朗读' });
  await toggle.waitFor();
  await page.waitForFunction(() => document.querySelector('input[switch]')?.classList.contains('switch') || 'switch' in HTMLInputElement.prototype);
  await page.waitForFunction(() => 'switch' in HTMLInputElement.prototype || document.adoptedStyleSheets.length > 0);
  assert.equal(await toggle.isChecked(), true);
  await toggle.focus(); await page.keyboard.press('Space'); assert.equal(await toggle.isChecked(), false);
  await page.keyboard.press('Space'); assert.equal(await toggle.isChecked(), true);
  const wordResponse = page.waitForResponse(response => response.url().endsWith(`/audio/word-bank/${fresh[0].id}/word.m4a`) && response.ok());
  await card.getByRole('button', { name: '开始词卡学习' }).click(); await wordResponse;
  const finalSentence = page.waitForResponse(response => response.url().endsWith(`/audio/word-bank/${fresh[0].id}/sentence-1.m4a`) && response.ok());
  await finalSentence;
  assert.equal(await page.evaluate(() => localStorage.getItem('english-wordbank-v1')), null, 'Listening alone is not learning evidence');
  for (const entry of fresh.slice(0, 5)) {
    await card.getByRole('heading', { name: entry.term, exact: true }).waitFor();
    await card.getByRole('button', { name: '读一遍，继续' }).click();
  }
  await card.getByRole('heading', { name: '这一轮完成了' }).waitFor();
  await card.getByText('认读新词 5 个', { exact: true }).waitFor();
  await card.getByText('复习独立答对 0 个', { exact: true }).waitFor();
  const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('english-wordbank-v1')));
  assert.equal(Object.keys(saved.entries).length, 5);
  assert.ok(Object.values(saved.entries).every(evidence => evidence[2] === 0 && evidence[3] === 0 && evidence[4].length === 0));
  assert.equal(await page.evaluate(() => window.wordAudioElements.length), 1, 'Reuse one media element across clips and words');
  await card.getByRole('button', { name: '继续下一轮' }).click();
  await card.getByRole('heading', { name: fresh[5].term, exact: true }).waitFor();
  await toggle.uncheck();
  assert.equal(await page.evaluate(() => window.wordAudioElements.every(audio => audio.paused)), true);
  await page.reload();
  await page.waitForFunction(() => document.querySelector('input[switch]')?.checked === false);
  assert.equal(await toggle.isChecked(), false);
  let requests = 0;
  const count = request => { if (request.url().includes('/audio/word-bank/')) requests++; };
  page.on('request', count);
  await card.getByRole('button', { name: '开始词卡学习' }).click();
  await card.getByRole('heading', { name: fresh[5].term, exact: true }).waitFor();
  await page.waitForTimeout(300); assert.equal(requests, 0, 'Muted preference survives reload');
  await card.getByRole('button', { name: '听词和例句' }).click();
  await page.waitForFunction(() => window.wordAudioElements.some(audio => !audio.paused));
  await page.evaluate(() => window.dispatchEvent(new CustomEvent('english-learning-audio-start', { detail: 'passage' })));
  assert.equal(await page.evaluate(() => window.wordAudioElements.every(audio => audio.paused)), true, 'Another learning module stops the old audio');
  await card.getByRole('button', { name: '听词和例句' }).click();
  await page.waitForFunction(() => window.wordAudioElements.some(audio => !audio.paused));
  await card.getByRole('button', { name: /^(返回今日学习|今天先到这里)$/ }).click();
  assert.equal(await page.evaluate(() => window.wordAudioElements.every(audio => audio.paused)), true, 'Returning cancels playback');
  page.off('request', count);
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth), false);
  assert.deepEqual(errors, [], 'No unhandled polyfill/media errors');

  // A blocked autoplay request must leave both the lesson and manual replay usable.
  const denied = await browser.newPage();
  await denied.addInitScript(() => {
    HTMLMediaElement.prototype.play = function () { return Promise.reject(new DOMException('Denied', 'NotAllowedError')); };
  });
  await denied.goto(base);
  const deniedCard = denied.getByRole('region', { name: '先补单词' });
  await deniedCard.getByRole('button', { name: '开始词卡学习' }).click();
  await deniedCard.getByText(/浏览器暂未允许自动朗读/).waitFor();
  await deniedCard.getByRole('button', { name: '听词和例句' }).waitFor();
  assert.equal(await denied.evaluate(() => localStorage.getItem('english-wordbank-v1')), null);
  await deniedCard.getByRole('button', { name: '读一遍，继续' }).click();
  await deniedCard.getByRole('heading', { name: fresh[1].term, exact: true }).waitFor();
  assert.equal(await denied.evaluate(() => Object.keys(JSON.parse(localStorage.getItem('english-wordbank-v1')).entries).length), 1);

  // Mix independent, assisted and incorrect reviews with two first-time exposures.
  const mixed = await browser.newPage({ viewport: { width: 320, height: 740 } });
  await mixed.goto(base);
  await mixed.evaluate(ids => {
    const at = Date.now() - 3 * 86400000;
    localStorage.setItem('english-wordbank-v1', JSON.stringify({ version: 1, entries: Object.fromEntries(ids.map(id => [id, [at, at + 86400000, 0, 0, []]])), days: [] }));
  }, fresh.slice(0, 3).map(entry => entry.id));
  await mixed.reload();
  let reviewAudio = 0;
  mixed.on('request', request => { if (request.url().includes('/audio/word-bank/')) reviewAudio++; });
  const mixedCard = mixed.getByRole('region', { name: '先补单词' });
  await mixedCard.getByRole('button', { name: '开始词卡学习' }).click();
  for (let index = 0; index < 3; index++) {
    await mixedCard.getByRole('heading', { name: fresh[index].term, exact: true }).waitFor();
    assert.equal(reviewAudio, 0, 'Independent reviews do not auto-play example answers');
    if (index === 1) await mixedCard.getByRole('button', { name: '还不认识，先看帮助' }).click();
    if (index === 2) {
      assert.equal(await mixedCard.getByRole('button', { name: '听词和例句' }).count(), 0, 'Help resets between words');
      const choices = mixedCard.getByRole('radio');
      for (const choice of await choices.all()) if (await choice.getAttribute('checked') === null) {
        const label = await choice.evaluate(input => input.closest('label').textContent);
        if (label !== fresh[index].meaning) { await choice.check(); break; }
      }
    } else await mixedCard.getByRole('radio', { name: fresh[index].meaning, exact: true }).check();
    await mixedCard.getByRole('button', { name: '确认答案', exact: true }).click();
    await mixedCard.getByRole('button', { name: '继续下一个', exact: true }).click();
  }
  for (const entry of fresh.slice(3, 5)) {
    await mixedCard.getByRole('heading', { name: entry.term, exact: true }).waitFor();
    await mixedCard.getByRole('button', { name: '读一遍，继续' }).click();
  }
  await mixedCard.getByRole('heading', { name: '这一轮完成了' }).waitFor();
  for (const text of ['认读新词 2 个', '复习独立答对 1 个', '借助帮助完成 1 个', '还需巩固 1 个']) await mixedCard.getByText(text, { exact: true }).waitFor();
  const mixedState = await mixed.evaluate(() => JSON.parse(localStorage.getItem('english-wordbank-v1')));
  assert.equal(mixedState.entries[fresh[0].id][2], 1);
  assert.equal(mixedState.entries[fresh[1].id][2], 0);
  assert.equal(mixedState.entries[fresh[2].id][2], 0);
  assert.equal(await mixed.evaluate(() => document.documentElement.scrollWidth > innerWidth), false);
  fs.mkdirSync('tmp/browser', { recursive: true });
  await mixed.screenshot({ path: 'tmp/browser/word-bank-round-320.png', fullPage: true });
  console.log('连续词卡通过：自动三段音频、单媒体复用、一词一次继续、五词汇总、下一轮、静音刷新、键盘开关、拒播降级、媒体互斥、退出停止、混合复测分类、320px布局。');
} finally { await browser.close(); }
