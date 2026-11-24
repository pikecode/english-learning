import assert from 'node:assert/strict';
import fs from 'node:fs';
import {chromium} from 'playwright';
const {entries}=JSON.parse(fs.readFileSync(new URL('../../src/modules/learning/word-bank-content.json',import.meta.url),'utf8'));
const browser=await chromium.launch({channel:process.env.PLAYWRIGHT_CHANNEL || 'chrome'});
try {
 const page=await browser.newPage({viewport:{width:320,height:740}});
 await page.goto(process.env.TEST_BASE_URL || 'http://localhost:3100');
 for(const [term,title] of [['neighbour','邻里之间互相帮助'],['team','球队准备比赛'],['gift','选一份小礼物'],['station','乘车去博物馆'],['nurse','像叔叔一样帮助别人'],['health','散步后充满活力'],['bowl','一起做午餐沙拉'],['recycle','校园里的环保行动'],['app','用电脑了解海洋'],['dictionary','查词后记一则笔记'],['project','合作准备一部短剧'],['mine','分清这些物品属于谁'],['passport','整理出行物品'],['nervous','演讲前，先和朋友练一练'],['trouble','遇到生词，先求助再放松'],['carry','合作布置一个阅读角'],['menu','一起看菜单，选一道菜']]) {
  const entry=entries.find(entry=>entry.term===term);
  const raw=await page.evaluate(id=>{
   for(const key of ['english-passage-cursor','english-passages-v1','english-vocabulary-v1','english-passage-checks']) localStorage.removeItem(key);
   const at=Date.now(),raw=JSON.stringify({version:1,entries:{[id]:[at,at+86400000,0,0,[]]},days:[]});
   localStorage.setItem('english-wordbank-v1',raw);return raw;
  },entry.id);
  await page.reload();
  await page.locator('.today h3').filter({hasText:title}).waitFor();
  await page.getByText('这篇会用到 1 个你学过的词卡目标词，在句子里再读一遍。',{exact:true}).waitFor();
  assert.equal(await page.evaluate(()=>localStorage.getItem('english-wordbank-v1')),raw,'推荐不得提升词卡等级');
  await page.getByRole('button',{name:'开始今天的学习',exact:true}).click();
  await page.getByRole('button',{name:'读一遍，继续',exact:true}).waitFor();
  assert.equal(await page.evaluate(()=>localStorage.getItem('english-vocabulary-v1')),null,'展示新词不能直接计为掌握');
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
  await page.getByRole('button',{name:'结束本次学习',exact:true}).click();
 }
 console.log('词卡到短文衔接通过：十七个关联场景按来源ID推荐、弱基础先认词、推荐与展示不提高掌握等级、320px布局。');
} finally {await browser.close();}
