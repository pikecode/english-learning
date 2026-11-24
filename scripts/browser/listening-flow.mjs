import assert from 'node:assert/strict';
import { chromium } from 'playwright';
const browser = await chromium.launch({ channel: process.env.PLAYWRIGHT_CHANNEL || 'chrome' });
try {
  const page = await browser.newPage({ viewport: { width: 320, height: 740 } });
  if (process.env.DEBUG_LISTENING) page.on('response', response => { if (response.url().includes('/audio/')) console.log(response.status(), response.url()); });
  await page.addInitScript(() => {
    const NativeAudio = window.Audio;
    window.listeningPlayers = [];
    window.Audio = function (...args) {
      const player = new NativeAudio(...args); window.listeningPlayers.push(player); return player;
    };
    window.Audio.prototype = NativeAudio.prototype;
  });
  await page.goto(process.env.TEST_BASE_URL || 'http://localhost:3100');
  await page.getByRole('button', { name: '能力训练', exact: true }).click();
  await page.locator('.cards article').filter({ has: page.getByRole('heading', { name: '听记关键信息', exact: true }) }).getByRole('button', { name: '开始训练' }).click();
  const checks = [
    ['after-school', ' PRACTICE. ', true, false],
    ['borrow-book', 'BORROW!', true, false],
    ['save-resources', 'save', true, true],
    ['carry-books', 'drop', false, false],
    ['carry-books', 'carry', true, true],
  ];
  for (const [index, [taskId, answer, correct, assisted]] of checks.entries()) {
    if (process.env.DEBUG_LISTENING) console.log('Listening case', index, taskId);
    await page.locator('#listening-answer').fill(answer);
    assert.equal(await page.getByRole('button', { name: '检查听记', exact: true }).isDisabled(), true, 'A new round requires a playback request');
    if (index === 2) await page.getByText('需要帮助，查看文字稿', { exact: true }).click();
    await page.getByRole('button', { name: '播放句子', exact: true }).click();
    // Replaying cached media need not emit another network response; require real playback completion.
    await page.waitForFunction(index => window.listeningPlayers[index]?.ended === true, index);
    await page.getByRole('button', { name: '播放句子', exact: true }).waitFor();
    assert.equal(await page.getByText('音频播放未完成，请重试或查看文字稿学习。', { exact: true }).count(), 0);
    await page.getByRole('button', { name: '检查听记', exact: true }).click();
    await page.getByRole('heading', { name: correct ? '关键词记对了' : '再听一遍，关注表示动作的词', exact: true }).waitFor();
    const records = await page.evaluate(() => JSON.parse(localStorage.getItem('english-skills-v1')));
    assert.equal(records.length, index + 1);
    assert.equal(records.at(-1).taskId, taskId);
    assert.equal(records.at(-1).correct, correct);
    assert.equal(records.at(-1).assisted, assisted);
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth), false);
    if (index < checks.length - 1) {
      await page.getByRole('button', { name: '再练一次', exact: true }).click();
      assert.equal(await page.locator('.skills-section details.learning-help').getAttribute('open'), null, 'Transcript closes between rounds');
    }
  }
  console.log('听记流程通过：四任务真实音频、英美拼写和大小写标点规范化、文字稿辅助重置、答错原题重练保留辅助、逐次证据与320px布局。');
} finally { await browser.close(); }
