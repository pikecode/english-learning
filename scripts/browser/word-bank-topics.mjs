import assert from 'node:assert/strict';
import fs from 'node:fs';
import { chromium } from 'playwright';
const { entries } = JSON.parse(fs.readFileSync(new URL('../../src/modules/learning/word-bank-content.json',import.meta.url),'utf8'));
const browser = await chromium.launch({channel:process.env.PLAYWRIGHT_CHANNEL || 'chrome'});
try {
 const page = await browser.newPage({viewport:{width:390,height:844}});
 const errors=[];page.on('pageerror',error=>errors.push(error.message));
 await page.goto(process.env.TEST_BASE_URL || 'http://localhost:3100');
 for (const term of ['red','bread','foot','train','rain']) {
  const index=entries.findIndex(entry=>entry.term === term), entry=entries[index];
  await page.evaluate(prior => {
   const now=Date.now();localStorage.setItem('english-wordbank-v1',JSON.stringify({version:1,entries:Object.fromEntries(prior.map(id=>[id,[now,now+86400000,0,0,[]]])),days:[]}));
  },entries.filter((item,position)=>item.id!==entry.id && (position<index || item.foundation)).map(item=>item.id));
  await page.reload();
  const card=page.getByRole('region',{name:'先补单词'});
  await card.getByRole('button',{name:'开始词卡学习'}).click();
  await card.getByRole('heading',{name:term,exact:true}).waitFor();
  for(const sentence of entry.sentences) {
   assert.equal(await card.getByText(sentence.en,{exact:true}).isVisible(),true);
   assert.equal(await card.getByText(sentence.zh,{exact:true}).isVisible(),true);
  }
  const [audio]=await Promise.all([
   page.waitForResponse(response=>response.url().endsWith(`/audio/word-bank/${entry.id}/sentence-1.m4a`)),
   card.getByRole('button',{name:'听词和例句'}).click(),
  ]);
  assert.ok(audio.ok());
  await card.getByRole('button',{name:'读一遍，继续'}).click();
  await card.getByText('已记录学过。隔天再独立检查，不急着记牢。', {exact:true}).or(card.getByRole('heading',{name:'这一轮完成了',exact:true})).first().waitFor();
  const evidence=await page.evaluate(id=>JSON.parse(localStorage.getItem('english-wordbank-v1')).entries[id],entry.id);
  assert.equal(evidence[2],0);assert.equal(evidence[3],0);assert.ok(evidence[1]>Date.now());
  await page.setViewportSize({width:320,height:740});
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
  await card.getByRole('button',{name: /^(返回今日学习|今天先到这里)$/}).click();
 }
 const red=entries.find(entry=>entry.term==='red');
 await page.evaluate(id=>{ const at=Date.now()-2*86400000;localStorage.setItem('english-wordbank-v1',JSON.stringify({version:1,entries:{[id]:[at,at+86400000,1,1,[]]},days:[]})); },red.id);
 await page.reload();
 const card=page.getByRole('region',{name:'先补单词'});
 await card.getByRole('button',{name:'开始词卡学习'}).click();
 await card.getByText('写出这个词的英语拼写。',{exact:true}).waitFor();
 assert.equal(await card.getByText('月份、星期首字母要大写。',{exact:true}).count(),0);
 await card.getByLabel('英语拼写').fill('RED');
 await card.getByRole('button',{name:'确认答案'}).click();
 await card.getByText('独立答对了，下次复习时间已记录。',{exact:true}).waitFor();
 assert.equal(await page.evaluate(id=>JSON.parse(localStorage.getItem('english-wordbank-v1')).entries[id][2],red.id),2);
 assert.deepEqual(errors,[]);
 console.log('词卡新主题通过：颜色、食物、身体、出行、自然五组真实音频与双语例句，先学不记掌握，320px布局。');
} finally {await browser.close();}
