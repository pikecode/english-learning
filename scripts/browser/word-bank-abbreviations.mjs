import assert from 'node:assert/strict';
import fs from 'node:fs';
import {chromium} from 'playwright';
const {entries}=JSON.parse(fs.readFileSync(new URL('../../src/modules/learning/word-bank-content.json',import.meta.url),'utf8'));
const browser=await chromium.launch({channel:process.env.PLAYWRIGHT_CHANNEL || 'chrome'});
try{
 const page=await browser.newPage({viewport:{width:320,height:740}});
 await page.goto(process.env.TEST_BASE_URL || 'http://localhost:3100');
 for(const term of ['a.m.','p.m.']){
  const entry=entries.find(e=>e.term===term);
  await page.evaluate(id=>{const at=Date.now()-2*86400000;localStorage.setItem('english-wordbank-v1',JSON.stringify({version:1,entries:{[id]:[at,at+86400000,1,1,[]]},days:[]}));},entry.id);
  await page.reload();const card=page.getByRole('region',{name:'先补单词'});
  await card.getByRole('button',{name:'开始词卡学习',exact:true}).click();
  await card.getByText('填写这个缩写，保留点号。',{exact:true}).waitFor();
  const context=await card.locator('.word-spelling-context > p[lang="en"]').textContent();
  assert.ok(context.includes('____'));assert.equal(context.toLowerCase().includes(term),false,'挖空不泄露完整缩写');
  await card.getByLabel('英语拼写',{exact:true}).fill(term.toUpperCase());
  await card.getByRole('button',{name:'确认答案',exact:true}).click();
  await card.getByRole('button',{name:'继续下一个',exact:true}).waitFor();
  const evidence=await page.evaluate(id=>JSON.parse(localStorage.getItem('english-wordbank-v1')).entries[id],entry.id);
  assert.equal(evidence[2],2);assert.equal(evidence[4].at(-1)[4],0,'点号任务条件不算额外帮助');
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
 }
 console.log('缩写拼写通过：句末目标正确挖空、点号条件题前可见、大写等价输入、不泄露答案或误记辅助、320px。');
}finally{await browser.close();}
