import assert from 'node:assert/strict';
import fs from 'node:fs';
import {chromium,webkit,devices} from 'playwright';
const engine=process.env.GRAMMAR_ENGINE==='webkit'?'webkit':'chrome';
const browser=await(engine==='webkit'?webkit.launch():chromium.launch({channel:'chrome'}));
const base=process.env.TEST_BASE_URL||'http://localhost:3100';
if(!['localhost','127.0.0.1','[::1]'].includes(new URL(base).hostname))throw Error('Local server required');
const fixture=JSON.parse(fs.readFileSync('scripts/browser/fixtures/grammar-history.json'));
try {
 const context=await browser.newContext({...engine==='webkit'?devices['iPhone 13']:{},viewport:{width:320,height:740}});
 const page=await context.newPage();
 await page.addInitScript(state=>{if(!localStorage.getItem('english-learning-v1'))localStorage.setItem('english-learning-v1',JSON.stringify(state));},fixture);
 await page.goto(base);await page.getByRole('button',{name:'我的进步',exact:true}).click();
 const history=page.locator('section.history');await history.getByText('查看逐题记录 · 1/1 题',{exact:true}).click();
 await history.getByText('可选：回想当时有把握吗？',{exact:true}).click();
 const group=history.getByRole('group',{name:'第1题回顾自评'});
 await page.evaluate(()=>{window.__writes=[];const native=Storage.prototype.setItem;Storage.prototype.setItem=function(key,value){if(key==='english-learning-v1'){window.__writes.push(value);if(window.__quota)throw new DOMException('quota','QuotaExceededError');}return native.call(this,key,value);};window.__quota=true;});
 await group.getByRole('button',{name:'主要靠猜',exact:true}).click();await history.getByText('这次自评未保存，再选一次可重试。',{exact:true}).waitFor();
 assert.equal(await group.getByRole('button',{name:'主要靠猜',exact:true}).getAttribute('aria-pressed'),'false');
 assert.deepEqual(await page.evaluate(()=>JSON.parse(localStorage.getItem('english-learning-v1'))),fixture);
 await page.evaluate(()=>window.__quota=false);await group.getByRole('button',{name:'主要靠猜',exact:true}).click();await history.getByText('自评已保存',{exact:true}).waitFor();
 const writes=await page.evaluate(()=>window.__writes.map(JSON.parse));assert.deepEqual(writes[0],writes[1]);
 let saved=await page.evaluate(()=>JSON.parse(localStorage.getItem('english-learning-v1')));assert.equal(saved.reviewConfidence.length,1);assert.deepEqual(saved.attempts,fixture.attempts);assert.deepEqual(saved.progress,fixture.progress);
 await group.getByRole('button',{name:'有把握',exact:true}).click();await history.getByText('回顾自评：有把握（可修改）',{exact:true}).waitFor();
 saved=await page.evaluate(()=>JSON.parse(localStorage.getItem('english-learning-v1')));assert.equal(saved.reviewConfidence.length,2);
 await page.reload();await page.getByRole('button',{name:'我的进步',exact:true}).click();await history.getByText('查看逐题记录 · 1/1 题',{exact:true}).click();await history.getByText('回顾自评：有把握（可修改）',{exact:true}).waitFor();
 assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
 const other=await context.newPage(),host=await context.newPage();
 for(const target of[other,host])await target.goto(base);
 await other.getByRole('button',{name:'我的进步',exact:true}).click();
 await other.locator('section.history').getByText('查看逐题记录 · 1/1 题',{exact:true}).click();
 for(const target of[page,other])await target.locator('.grammar-confidence > summary').click();
 fs.mkdirSync('tmp/browser',{recursive:true});
 await page.locator('.grammar-response').first().screenshot({path:`tmp/browser/grammar-confidence-${engine}-320.png`});
 async function hold(){await host.evaluate(()=>{window.__release=null;void navigator.locks.request('english-grammar:guest',()=>new Promise(resolve=>{window.__release=resolve;}));});await host.waitForFunction(()=>typeof window.__release==='function');}
 const release=()=>host.evaluate(()=>window.__release());
 const read=()=>host.evaluate(()=>JSON.parse(localStorage.getItem('english-learning-v1')));
 async function observeWriter(target){const expected=await target.evaluate(()=>localStorage.getItem('english-learning-v1'));await host.waitForFunction(expected=>localStorage.getItem('english-learning-v1')===expected,expected);}
 for(const target of[page,other])await target.evaluate(()=>{window.__concurrentWrites=[];const native=Storage.prototype.setItem;Storage.prototype.setItem=function(key,value){if(key==='english-learning-v1')window.__concurrentWrites.push({before:JSON.parse(localStorage.getItem(key)),next:JSON.parse(value)});return native.call(this,key,value);};});
 await hold();
 await page.getByRole('group',{name:'第1题回顾自评'}).getByRole('button',{name:'主要靠猜',exact:true}).click();
 await other.getByRole('group',{name:'第1题回顾自评'}).getByRole('button',{name:'不太确定',exact:true}).click();
 for(const target of[page,other]){
   await target.locator('.grammar-confidence').getByText('正在保存自评…',{exact:true}).waitFor();
   for(const button of await target.locator('.grammar-confidence button').all())assert.equal(await button.isDisabled(),true);
 }
 assert.equal((await read()).reviewConfidence.length,2);await release();
 for(const target of[page,other])await target.locator('.grammar-confidence').getByText('自评已保存',{exact:true}).waitFor();
 const snapshots=await Promise.all([page,other,host].map(target=>target.evaluate(()=>({state:JSON.parse(localStorage.getItem('english-learning-v1')),writes:window.__concurrentWrites}))));
 if(snapshots.some(value=>value.state?.reviewConfidence?.length!==4))fs.writeFileSync(`tmp/browser/grammar-confidence-${engine}-concurrency-observation.json`,JSON.stringify({at:new Date().toISOString(),snapshots},null,2));
 // Assert both actual write payloads before waiting for asynchronous storage
 // propagation to the observer page. A [3,3] overwrite must never pass.
 assert.deepEqual(snapshots.slice(0,2).flatMap(value=>value.writes.map(write=>write.next.reviewConfidence.length)).sort(),[3,4]);
 for(const target of[page,other,host])await target.waitForFunction(()=>JSON.parse(localStorage.getItem('english-learning-v1')??'null')?.reviewConfidence?.length===4);
 assert.equal((await read()).reviewConfidence.length,4);assert.deepEqual((await read()).attempts,fixture.attempts);assert.deepEqual((await read()).progress,fixture.progress);
 await hold();await page.getByRole('group',{name:'第1题回顾自评'}).getByRole('button',{name:'有把握',exact:true}).click();
 await page.locator('.grammar-confidence').getByText('这次自评未保存，再选一次可重试。',{exact:true}).waitFor();assert.equal((await read()).reviewConfidence.length,4);await release();
 await page.getByRole('group',{name:'第1题回顾自评'}).getByRole('button',{name:'有把握',exact:true}).click();await page.locator('.grammar-confidence').getByText('自评已保存',{exact:true}).waitFor();await observeWriter(page);assert.equal((await read()).reviewConfidence.length,5);
 await hold();await page.getByRole('group',{name:'第1题回顾自评'}).getByRole('button',{name:'主要靠猜',exact:true}).click();
 await page.locator('.grammar-confidence').getByText('正在保存自评…',{exact:true}).waitFor();
 await host.evaluate(()=>localStorage.setItem('english-local-owner-v1','changed-owner'));await release();
 await page.locator('.grammar-confidence').getByText('这次自评未保存，再选一次可重试。',{exact:true}).waitFor();assert.equal((await read()).reviewConfidence.length,5);
 await host.evaluate(()=>localStorage.removeItem('english-local-owner-v1'));
 await page.evaluate(()=>Object.defineProperty(navigator,'locks',{value:undefined,configurable:true}));
 await page.getByRole('group',{name:'第1题回顾自评'}).getByRole('button',{name:'主要靠猜',exact:true}).click();await page.locator('.grammar-confidence').getByText('自评已保存',{exact:true}).waitFor();await observeWriter(page);assert.equal((await read()).reviewConfidence.length,6);
 assert.deepEqual((await read()).attempts,fixture.attempts);assert.deepEqual((await read()).progress,fixture.progress);
 console.log(`${engine}: optional retrospective confidence, failed-save honesty, stable retry, immutable answers/progress, append edit and refresh, two-page lock merge and frozen inputs, timeout, owner change refusal, no-lock single-page fallback, 320px passed.`);
} finally {await browser.close();}
