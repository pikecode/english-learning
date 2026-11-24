import assert from 'node:assert/strict';
import fs from 'node:fs';
import { chromium } from 'playwright';
const { texts } = JSON.parse(fs.readFileSync(new URL('../../src/modules/learning/listening-notices.json', import.meta.url), 'utf8'));
const base = process.env.TEST_BASE_URL || 'http://localhost:3100';
if (!['localhost', '127.0.0.1', '[::1]'].includes(new URL(base).hostname)) throw Error('备份检查只允许本机地址');
const browser = await chromium.launch({ channel: process.env.PLAYWRIGHT_CHANNEL || 'chrome' });
try {
 const page = await browser.newPage({ viewport: { width: 320, height: 740 } });
 const errors = []; page.on('pageerror', error => errors.push(error.message));
 await page.addInitScript(() => {
  const NativeAudio = window.Audio; window.noticePlayers = [];
  window.Audio = function (...args) { const audio = new NativeAudio(...args); window.noticePlayers.push(audio); return audio; };
  window.Audio.prototype = NativeAudio.prototype;
 });
 await page.goto(base);
 await page.evaluate(() => {
  const at = Date.now() - 10000;
  localStorage.setItem('english-skills-v1', JSON.stringify(['after-school', 'borrow-book', 'save-resources', 'carry-books'].map((taskId, index) => ({ id: `old-listening-${index}`, kind: 'listening', taskId, at: new Date(at + index).toISOString(), correct: true, assisted: false }))));
 });
 await page.reload();
 const begin = async () => {
  await page.getByRole('button', { name: '能力训练', exact: true }).click();
  await page.locator('.cards article').filter({ has: page.getByRole('heading', { name: '听记关键信息', exact: true }) }).getByRole('button', { name: '开始训练', exact: true }).click();
 };
 await begin();
 let count = 4;
 for (let round = 0; round < 4; round++) {
  const notice = texts[Math.floor(round / 2)], retry = round % 2 === 1;
  await page.getByRole('heading', { name: notice.title, exact: true }).waitFor();
  assert.equal(await page.locator('.notice-listening input').count(), 3);
  assert.equal(await page.locator('.notice-listening details').getAttribute('open'), null);
  const values = notice.questions.map(question => question.answers[0]);
  if (round === 0) values[2] = 'book';
  if (round === 2) values[0] = '4:00';
  for (const [index, question] of notice.questions.entries()) await page.getByLabel(question.template, { exact: true }).fill(values[index]);
  assert.equal(await page.getByRole('button', { name: '提交三条听记', exact: true }).isDisabled(), true);
  if (round === 2) {
   await page.getByText('需要帮助，查看文字稿', { exact: true }).click();
   await page.getByText(notice.translation, { exact: true }).waitFor();
   await page.getByText('需要帮助，查看文字稿', { exact: true }).click();
  }
  const before = await page.evaluate(() => window.noticePlayers.length);
  await page.getByRole('button', { name: '播放通知', exact: true }).click();
  if (round === 0) assert.equal(await page.getByRole('button', { name: '提交三条听记', exact: true }).isDisabled(), true, 'A request is not completed listening');
  await page.waitForFunction(index => window.noticePlayers[index]?.ended === true, before, { timeout: 60000 });
  assert.equal(await page.getByText('音频播放未完成，请重试或查看文字稿学习。', { exact: true }).count(), 0);
  assert.equal(await page.evaluate(() => window.noticePlayers.length), before + 1, 'One playback can answer all three blanks');
  if (round === 0) {
   await page.evaluate(() => {
    window.noticeSetItem = Storage.prototype.setItem;
    Storage.prototype.setItem = function (key, value) { if (key === 'english-skills-v1') throw new DOMException('Full', 'QuotaExceededError'); return window.noticeSetItem.call(this, key, value); };
   });
   await page.getByRole('button', { name: '提交三条听记', exact: true }).click();
   await page.getByText('本次记录尚未保存，请重试；当前输入仍在本页。', { exact: true }).waitFor();
   assert.equal(await page.evaluate(() => JSON.parse(localStorage.getItem('english-skills-v1')).length), count, 'A failed batch stores none of its three records');
   for (const [index, question] of notice.questions.entries()) assert.equal(await page.getByLabel(question.template, { exact: true }).inputValue(), values[index]);
   assert.equal(await page.locator('.notice-listening .feedback').count(), 0);
   await page.evaluate(() => { Storage.prototype.setItem = window.noticeSetItem; });
  }
  await page.getByRole('button', { name: '提交三条听记', exact: true }).click(); count += 3;
  await page.getByRole('heading', { name: `已记录 ${retry ? 3 : 2} / 3 条正确信息`, exact: true }).waitFor();
  const records = await page.evaluate(() => JSON.parse(localStorage.getItem('english-skills-v1')));
  assert.equal(records.length, count);
  const submitted = records.slice(-3);
  assert.deepEqual(submitted.map(record => record.taskId), notice.questions.map(question => question.id));
  assert.ok(submitted.every(record => record.assisted === (round > 0)), 'Retry and transcript use remain assisted for all three answers');
  assert.deepEqual(submitted.map(record => record.correct), retry ? [true, true, true] : round === 0 ? [true, true, false] : [false, true, true]);
  for (const question of notice.questions) await page.locator('.notice-listening .feedback').getByText(question.evidence, { exact: true }).first().waitFor();
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth), false);
  if (round < 3) {
   await page.getByRole('button', { name: retry ? '继续下一项听记' : '看懂了，再练这段通知', exact: true }).click();
   if (round === 1) {
    await page.getByRole('heading', { name: texts[1].title, exact: true }).waitFor();
    await page.reload(); await begin();
   }
  }
 }
 const raw = await page.evaluate(() => localStorage.getItem('english-skills-v1'));
 const records = JSON.parse(raw); assert.equal(records.length, 16); assert.equal(new Set(records.map(record => record.id)).size, 16);
 const current = await (await page.request.get(`${base}/api/learning-backup`)).json();
 const stored = await page.request.put(`${base}/api/learning-backup`, { headers: { Origin: new URL(base).origin }, data: { revision: current.revision, expectedScope: current.scope, data: { 'english-skills-v1': raw } } });
 assert.ok(stored.ok(), await stored.text());
 const restored = await (await page.request.get(`${base}/api/learning-backup`)).json(); assert.deepEqual(JSON.parse(restored.data['english-skills-v1']), records);
 fs.mkdirSync('tmp/browser', { recursive: true }); await page.screenshot({ path: 'tmp/browser/listening-notice-320.png', fullPage: true });
 const fallback = await browser.newPage();
 await fallback.addInitScript(() => { HTMLMediaElement.prototype.play = function () { return Promise.reject(new DOMException('Denied', 'NotAllowedError')); }; });
 await fallback.goto(base);
 await fallback.evaluate(() => {
  const at = Date.now(); localStorage.setItem('english-skills-v1', JSON.stringify(['after-school', 'borrow-book', 'save-resources', 'carry-books'].map((taskId, index) => ({ id: `fallback-old-${index}`, kind: 'listening', taskId, at: new Date(at).toISOString(), correct: true, assisted: false }))));
 });
 await fallback.reload(); await fallback.getByRole('button', { name: '能力训练', exact: true }).click();
 await fallback.locator('.cards article').filter({ has: fallback.getByRole('heading', { name: '听记关键信息', exact: true }) }).getByRole('button', { name: '开始训练', exact: true }).click();
 for (const question of texts[0].questions) await fallback.getByLabel(question.template, { exact: true }).fill(question.answers[0]);
 await fallback.getByRole('button', { name: '播放通知', exact: true }).click();
 await fallback.getByText('音频播放未完成，请重试或查看文字稿学习。', { exact: true }).waitFor();
 assert.equal(await fallback.getByRole('button', { name: '提交三条听记', exact: true }).isDisabled(), true);
 await fallback.getByText('需要帮助，查看文字稿', { exact: true }).click();
 await fallback.getByRole('button', { name: '提交三条听记', exact: true }).click();
 await fallback.getByRole('heading', { name: '已记录 3 / 3 条正确信息', exact: true }).waitFor();
 assert.equal(await fallback.evaluate(() => JSON.parse(localStorage.getItem('english-skills-v1')).slice(-3).every(record => record.assisted)), true);
 assert.deepEqual(errors, []);
 console.log('通知听记通过：两段真实完整播放、请求不冒充完成、拒播文字辅助、一次听取三空、变更时间与否定信息、辅助整组标记、失败原子重试、纠错不跳组、刷新续组、服务端备份与320px布局。');
} finally { await browser.close(); }
