import assert from 'node:assert/strict';
import fs from 'node:fs';
import { chromium } from 'playwright';
const resource=JSON.parse(fs.readFileSync(new URL('../../src/modules/learning/passage-expansion.json',import.meta.url),'utf8'));
const browser=await chromium.launch({channel:process.env.PLAYWRIGHT_CHANNEL || 'chrome'});
try {
 const page=await browser.newPage({viewport:{width:320,height:740}});
 await page.goto(process.env.TEST_BASE_URL || 'http://localhost:3100');
 const region=page.locator('.transfer');
 async function seed(id,legacy=false) {
  await page.evaluate(({id,legacy})=>{
   localStorage.setItem('english-passages-v1',JSON.stringify({version:1,progress:{[id]:{listened:[0,1,2,3],followed:[0,1,2,3],recalled:{},transfer:legacy,updatedAt:new Date().toISOString(),dueAt:null}}}));
   localStorage.setItem('english-passage-cursor',JSON.stringify({passageId:id,sentenceIndex:3,stage:4,revealed:false,firstWord:false}));
   localStorage.removeItem('english-passage-checks');
  },{id,legacy});
  await page.reload();await page.getByRole('button',{name:'接着上次学',exact:true}).click();
 }
 const course=resource.passages.find(p=>p.id==='whose-bags');
 await seed(course.id);
 assert.equal(await region.getByText(course.transfer.example,{exact:true}).count(),0);
 // A failed write must not expose an unrecorded hint.
 await page.evaluate(()=>{window.originalTransferSet=Storage.prototype.setItem;Storage.prototype.setItem=function(key,value){if(key==='english-passages-v1')throw new DOMException('quota','QuotaExceededError');return window.originalTransferSet.call(this,key,value);};});
 await region.getByRole('button',{name:'还不会，先看完整句',exact:true}).click();
 assert.equal(await region.getByRole('complementary',{name:'换词提示'}).count(),0);
 assert.equal(await page.evaluate(id=>JSON.parse(localStorage.getItem('english-passages-v1')).progress[id].transferHelpUsed,course.id),undefined);
 await page.evaluate(()=>{Storage.prototype.setItem=window.originalTransferSet;delete window.originalTransferSet;});
 await region.getByRole('button',{name:'还不会，先看完整句',exact:true}).click();
 await region.getByRole('complementary',{name:'换词提示'}).getByText(course.transfer.example,{exact:true}).waitFor();
 await region.getByLabel('填入一个英文单词',{exact:true}).fill('not-the-word');
 await region.getByRole('button',{name:'检查表达',exact:true}).click();
 let record=await page.evaluate(id=>JSON.parse(localStorage.getItem('english-passages-v1')).progress[id],course.id);
 assert.equal(record.transfer,false);assert.equal(record.transferHelpUsed,true);
 await page.reload();await page.getByRole('button',{name:'接着上次学',exact:true}).click();
 await region.getByText('这篇换词练习用过提示，可以再次打开查看。',{exact:true}).waitFor();
 await region.getByLabel('填入一个英文单词',{exact:true}).fill(course.transfer.answers[0]);
 await region.getByRole('button',{name:'检查表达',exact:true}).click();
 await region.getByRole('button',{name:'完成换词，检查理解',exact:true}).waitFor();
 record=await page.evaluate(id=>JSON.parse(localStorage.getItem('english-passages-v1')).progress[id],course.id);
 assert.equal(record.transfer,true);assert.equal(record.transferHelpUsed,true);
 assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
 for(const [id,legacy] of [['packing-trip',false],['whose-bags',true]]) {
  const item=resource.passages.find(p=>p.id===id);await seed(id,legacy);
  await region.getByLabel('填入一个英文单词',{exact:true}).fill(item.transfer.answers[0]);
  await region.getByRole('button',{name:'检查表达',exact:true}).click();
  await region.getByRole('button',{name:'完成换词，检查理解',exact:true}).waitFor();
  const saved=await page.evaluate(id=>JSON.parse(localStorage.getItem('english-passages-v1')).progress[id],id);
  assert.equal(saved.transfer,true);assert.equal(saved.transferHelpUsed,legacy?undefined:false);
 }
 fs.mkdirSync('tmp/browser',{recursive:true});await page.screenshot({path:'tmp/browser/passage-transfer-help-320.png',fullPage:true});
 console.log('换词求助通过：完整句提示、保存失败不泄露、错答/刷新保留帮助事实、无提示完成、旧记录不推断独立、320px布局。');
} finally {await browser.close();}
