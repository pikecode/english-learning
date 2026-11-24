import assert from 'node:assert/strict';
import { webkit, devices } from 'playwright';

const browser = await webkit.launch({ headless: true });
try {
  const context = await browser.newContext({ ...devices['iPhone 13'] });
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.addInitScript(() => {
    const NativeAudio = window.Audio;
    window.webkitLearningPlayers = [];
    window.Audio = function (...args) {
      const player = new NativeAudio(...args);
      window.webkitLearningPlayers.push(player);
      return player;
    };
    window.Audio.prototype = NativeAudio.prototype;
  });
  await page.goto(process.env.TEST_BASE_URL || 'http://localhost:3100');
  const fits = async () => assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth), false);
  await page.getByRole('heading', { name: '今天，学会几句英语。', exact: true }).waitFor();
  await fits();
  await page.getByRole('button', { name: '能力训练', exact: true }).click();
  const enter = name => page.locator('.cards article').filter({ has: page.getByRole('heading', { name, exact: true }) }).getByRole('button', { name: '开始训练', exact: true }).click();
  await enter('单词形式练习');
  await page.getByLabel('英语词形', { exact: true }).fill('boxes');
  await page.getByRole('button', { name: '检查并保存', exact: true }).click();
  await page.getByRole('heading', { name: '这次用对了', exact: true }).waitFor();
  await fits();
  await page.getByRole('button', { name: '回到能力训练', exact: true }).click();
  await enter('英文消息写作');
  await page.getByText('需要帮助，看看句子支架', { exact: true }).click();
  await page.getByLabel('第 1 句，第 1 处英文短语', { exact: true }).fill('the reading club');
  await page.getByRole('button', { name: '加入第 1 句', exact: true }).click();
  assert.equal(await page.getByLabel('我的英文消息', { exact: true }).inputValue(), 'I recommend the reading club.');
  await page.getByRole('button', { name: '保存这一版', exact: true }).click();
  await page.getByRole('heading', { name: '这一版留下来了', exact: true }).waitFor();
  await fits();
  await page.getByRole('button', { name: '回到能力训练', exact: true }).click();
  await enter('听记关键信息');
  await page.locator('#listening-answer').fill('practise');
  assert.equal(await page.getByRole('button', { name: '检查听记', exact: true }).isDisabled(), true);
  await page.getByRole('button', { name: '播放句子', exact: true }).click();
  await page.waitForFunction(() => window.webkitLearningPlayers.some(player => player.ended === true));
  await page.getByRole('button', { name: '检查听记', exact: true }).click();
  await page.getByRole('heading', { name: '关键词记对了', exact: true }).waitFor();
  const records = await page.evaluate(() => JSON.parse(localStorage.getItem('english-skills-v1')));
  assert.equal(records.length, 3);
  assert.equal(new Set(records.map(record => record.id)).size, 3);
  assert.equal(records.find(record => record.kind === 'writing').assisted, true);
  assert.equal(records.find(record => record.kind === 'listening').assisted, false);
  await page.reload();
  assert.equal(await page.evaluate(() => JSON.parse(localStorage.getItem('english-skills-v1')).length), 3);
  await page.getByText('查看短文和学习记录', { exact: true }).click();
  await page.locator('.passage-grid article').filter({ has: page.getByRole('heading', { name: '加入学校球队', exact: true }) }).getByRole('button', { name: '学习这篇', exact: true }).click();
  await page.getByRole('heading', { name: 'I', exact: true }).waitFor();
  await page.getByRole('button', { name: '读一遍，继续', exact: true }).click();
  await page.getByRole('heading', { name: 'like', exact: true }).waitFor();
  assert.equal(await page.evaluate(() => JSON.parse(localStorage.getItem('english-vocabulary-v1')).i.status), 'learning');
  await fits();
  assert.deepEqual(errors, []);
  console.log('WebKit mobile: home layout, word forms, assisted sentence drafting, real listening completion, mixed record persistence and low-foundation passage vocabulary passed. This is emulation, not physical iPhone verification.');
} finally {
  await browser.close();
}
