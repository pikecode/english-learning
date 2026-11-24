import assert from 'node:assert/strict';
import fs from 'node:fs';
import {chromium} from 'playwright';
const {entries}=JSON.parse(fs.readFileSync(new URL('../../src/modules/learning/word-bank-content.json',import.meta.url),'utf8'));
const browser=await chromium.launch({channel:process.env.PLAYWRIGHT_CHANNEL || 'chrome'});
try {
 const page=await browser.newPage({viewport:{width:320,height:740}});
 await page.goto(process.env.TEST_BASE_URL || 'http://localhost:3100');
 const card=page.getByRole('region',{name:'先补单词'});
 for(const term of ['be','can','ice cream',"o'clock",'TV']) {
  const index=entries.findIndex(entry=>entry.term===term),entry=entries[index];
  await page.evaluate(ids=>{const at=Date.now();localStorage.setItem('english-wordbank-v1',JSON.stringify({version:1,entries:Object.fromEntries(ids.map(id=>[id,[at,at+86400000,0,0,[]]])),days:[]}));},entries.filter((item,position)=>item.id!==entry.id && (position<index || item.foundation)).map(item=>item.id));
  await page.reload();await card.getByRole('button',{name:'开始词卡学习'}).click();await card.getByRole('heading',{name:term,exact:true}).waitFor();
  for(const sentence of entry.sentences) await card.getByText(sentence.zh,{exact:true}).waitFor();
  if(term==='be') await card.getByText(entry.usageNote,{exact:true}).waitFor();
  const [response]=await Promise.all([page.waitForResponse(response=>response.url().endsWith(`/audio/word-bank/${entry.id}/sentence-1.m4a`)),card.getByRole('button',{name:'听词和例句'}).click()]);assert.ok(response.ok());
  await card.getByRole('button',{name:'读一遍，继续'}).click();await card.getByText('已记录学过。隔天再独立检查，不急着记牢。', {exact:true}).or(card.getByRole('heading',{name:'这一轮完成了',exact:true})).first().waitFor();
  await card.getByRole('button',{name: /^(返回今日学习|今天先到这里)$/}).click();
 }
 const advanced=entries.find(entry=>!entry.foundation),basic=entries.find(entry=>entry.foundation);
 await page.evaluate(id=>{const at=Date.now()-2*86400000;localStorage.setItem('english-wordbank-v1',JSON.stringify({version:1,entries:{[id]:[at,at+86400000,0,0,[]]},days:[]}));},advanced.id);
 await page.reload();await card.getByRole('button',{name:'开始词卡学习'}).click();await card.getByRole('heading',{name:advanced.term,exact:true}).waitFor();
 await card.getByRole('radio',{name:advanced.meaning,exact:true}).check();await card.getByRole('button',{name:'确认答案',exact:true}).click();
 await card.getByRole('button',{name:'继续下一个',exact:true}).click();await card.getByRole('heading',{name:basic.term,exact:true}).waitFor();
 await card.getByRole('button',{name: /^(返回今日学习|今天先到这里)$/}).click();
 for(const [term,input,stage] of [["o'clock",'o’clock',2],["o'clock",'oclock',0],['ice cream','ice   cream',2],['ice cream','icecream',0],['its',"it's",0],['its','its',2],['Mr','Mr.',2],['Mr','mr',0],['PE','physical education',2],['TV','television',2]]) {
  const entry=entries.find(entry=>entry.term===term);
  await page.evaluate(id=>{const at=Date.now()-2*86400000;localStorage.setItem('english-wordbank-v1',JSON.stringify({version:1,entries:{[id]:[at,at+86400000,1,1,[]]},days:[]}));},entry.id);
  await page.reload();await card.getByRole('button',{name:'开始词卡学习'}).click();
  if(entry.caseSensitive) {await card.getByText(entry.caseInstruction,{exact:true}).waitFor();assert.equal(entry.caseInstruction.includes(entry.term),false);}
  await card.getByLabel('英语拼写',{exact:true}).fill(input);await card.getByRole('button',{name:'确认答案',exact:true}).click();await card.getByRole('button',{name:'继续下一个',exact:true}).waitFor();
  assert.equal(await page.evaluate(id=>JSON.parse(localStorage.getItem('english-wordbank-v1')).entries[id][2],entry.id),stage);
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);await card.getByRole('button',{name: /^(返回今日学习|今天先到这里)$/}).click();
 }
 console.log('基础路径通过：五类基础词真实音频与用法，到期优先于新基础词，手机撇号和词组空格，its区别，称谓/缩写，大小写指令不泄露答案，320px布局。');
} finally {await browser.close();}
