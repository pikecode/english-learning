import assert from 'node:assert/strict';
import fs from 'node:fs';
import {chromium} from 'playwright';
const {entries}=JSON.parse(fs.readFileSync(new URL('../../src/modules/learning/word-bank-content.json',import.meta.url),'utf8'));
const browser=await chromium.launch({channel:process.env.PLAYWRIGHT_CHANNEL || 'chrome'});
try {
 const page=await browser.newPage({viewport:{width:320,height:740}});
 await page.goto(process.env.TEST_BASE_URL || 'http://localhost:3100');
 const card=page.getByRole('region',{name:'先补单词'});
 for(const term of ['person','nurse','excited','ship','gift']) {
  const index=entries.findIndex(entry=>entry.term===term),entry=entries[index];
  await page.evaluate(ids=>{const at=Date.now();localStorage.setItem('english-wordbank-v1',JSON.stringify({version:1,entries:Object.fromEntries(ids.map(id=>[id,[at,at+86400000,0,0,[]]])),days:[]}));},entries.filter((item,position)=>item.id!==entry.id && (position<index || item.foundation)).map(item=>item.id));
  await page.reload();await card.getByRole('button',{name:'开始词卡学习'}).click();
  await card.getByRole('heading',{name:term,exact:true}).waitFor();
  for(const sentence of entry.sentences) await card.getByText(sentence.zh,{exact:true}).waitFor();
  const [response]=await Promise.all([page.waitForResponse(response=>response.url().endsWith(`/audio/word-bank/${entry.id}/sentence-1.m4a`)),card.getByRole('button',{name:'听词和例句'}).click()]);assert.ok(response.ok());
  await card.getByRole('button',{name:'读一遍，继续'}).click();
  await card.getByText('已记录学过。隔天再独立检查，不急着记牢。', {exact:true}).or(card.getByRole('heading',{name:'这一轮完成了',exact:true})).first().waitFor();
  await card.getByRole('button',{name: /^(返回今日学习|今天先到这里)$/}).click();
 }
 const gift=entries.find(entry=>entry.term==='gift');
 await page.evaluate(id=>{const at=Date.now()-2*86400000;localStorage.setItem('english-wordbank-v1',JSON.stringify({version:1,entries:{[id]:[at,at+86400000,0,0,[]]},days:[]}));},gift.id);
 await page.reload();await card.getByRole('button',{name:'开始词卡学习'}).click();
 const radios=card.getByRole('radio');assert.equal(await radios.count(),3);
 const labels=await card.locator('fieldset label').allTextContents();assert.equal(new Set(labels).size,3);
 assert.equal(await card.getByRole('radio',{name:'礼物',exact:true}).count(),1);
 await card.getByRole('radio',{name:'礼物',exact:true}).check();await card.getByRole('button',{name:'确认答案',exact:true}).click();
 await card.getByText('独立答对了，下次复习时间已记录。',{exact:true}).waitFor();
 await card.getByRole('heading',{name:'gift',exact:true}).waitFor();
 assert.equal(await page.evaluate(id=>JSON.parse(localStorage.getItem('english-wordbank-v1')).entries[id][2],gift.id),1);
 await card.getByRole('button',{name: /^(返回今日学习|今天先到这里)$/}).click();
 for(const [term,input] of [['neighbour','neighbor'],['bike','bicycle']]) {
  const entry=entries.find(entry=>entry.term===term);
  await page.evaluate(id=>{const at=Date.now()-2*86400000;localStorage.setItem('english-wordbank-v1',JSON.stringify({version:1,entries:{[id]:[at,at+86400000,1,1,[]]},days:[]}));},entry.id);
  await page.reload();await card.getByRole('button',{name:'开始词卡学习'}).click();
  await card.getByLabel('英语拼写',{exact:true}).fill(input);await card.getByRole('button',{name:'确认答案',exact:true}).click();
  await card.getByText('独立答对了，下次复习时间已记录。',{exact:true}).waitFor();
  assert.equal(await page.evaluate(id=>JSON.parse(localStorage.getItem('english-wordbank-v1')).entries[id][2],entry.id),2);
  await card.getByRole('button',{name: /^(返回今日学习|今天先到这里)$/}).click();
 }
 assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
 console.log('人物活动词卡通过：五主题实际音频与双语例句、同义释义选项去重、答后保持题型、来源限定别名、320px布局。');
} finally {await browser.close();}
