import assert from 'node:assert/strict';
import fs from 'node:fs';
import {chromium,webkit} from 'playwright';
const base=process.env.TEST_BASE_URL||'http://localhost:3100';
const results=[];
for(const engine of [chromium,webkit]){
 const browser=await engine.launch(engine===chromium?{channel:process.env.PLAYWRIGHT_CHANNEL||'chrome'}:{});
 try{
  const context=await browser.newContext({viewport:{width:320,height:740}});
  const p=await context.newPage(),q=await context.newPage();
  const errors=[];for(const page of[p,q])page.on('pageerror',e=>errors.push(e.message));
  await Promise.all([p,q].map(page=>page.goto(base)));
  for(const page of[p,q]){
   await page.getByRole('button',{name:'我的进步',exact:true}).click();
   await page.getByRole('button',{name:'基础诊断 · 6 题',exact:true}).click();
   await page.locator('.workspace input[type=radio]').first().check();
   // The database must serialize saves even without native Web Locks.
   await page.evaluate(()=>Object.defineProperty(navigator,'locks',{value:undefined,configurable:true}));
  }
  await p.getByRole('button',{name:'确认答案',exact:true}).click();await p.locator('.workspace .feedback').waitFor();
  const first=await p.evaluate(()=>JSON.parse(localStorage.getItem('english-learning-v1')));
  assert.equal(first.attempts.length,1);
  // Deterministic stale renderer: every mirror read returns pre-save empty data.
  await q.evaluate(()=>{window.originalGrammarGet=Storage.prototype.getItem;Storage.prototype.getItem=function(key){return key==='english-learning-v1'?null:window.originalGrammarGet.call(this,key);};});
  await q.getByRole('button',{name:'确认答案',exact:true}).click();await q.locator('.workspace .feedback').waitFor();
  const saved=await q.evaluate(()=>{Storage.prototype.getItem=window.originalGrammarGet;return JSON.parse(localStorage.getItem('english-learning-v1'));});
  assert.equal(saved.attempts.length,2);assert.ok(saved.attempts.some(a=>a.id===first.attempts[0].id));
  // An asynchronous database abort after a mirror write restores committed data.
  await q.getByRole('button',{name:'继续下一题',exact:true}).click();await q.locator('.workspace input[type=radio]').first().check();
  await q.evaluate(()=>{window.originalGrammarPut=IDBObjectStore.prototype.put;IDBObjectStore.prototype.put=function(...args){const request=window.originalGrammarPut.apply(this,args);if(this.name==='owners')request.addEventListener('success',()=>this.transaction.abort(),{once:true});return request;};});
  await q.getByRole('button',{name:'确认答案',exact:true}).click();
  await q.getByText('本次专项记录尚未保存，请重试；当前选择仍保留。',{exact:true}).waitFor();
  assert.equal(await q.locator('.workspace .feedback').count(),0);
  const rolledBack=await q.evaluate(()=>JSON.parse(localStorage.getItem('english-learning-v1')));assert.deepEqual(rolledBack,saved);
  await q.evaluate(()=>{IDBObjectStore.prototype.put=window.originalGrammarPut;});
  await q.getByRole('button',{name:'确认答案',exact:true}).click();await q.locator('.workspace .feedback').waitFor();
  const retried=await q.evaluate(()=>JSON.parse(localStorage.getItem('english-learning-v1')));assert.equal(retried.attempts.length,3);
  await p.getByRole('button',{name:'返回学习地图',exact:true}).click();
  await p.getByRole('button',{name:'我的进步',exact:true}).click();
  await p.getByText('学习数据与备份',{exact:true}).click();
  await p.locator('input[type=file]').setInputFiles({name:'empty-backup.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify({version:1,exportedAt:new Date().toISOString(),data:{}}))});
  await p.getByRole('heading',{name:'恢复预览',exact:true}).waitFor();
  // LAN HTTP has getRandomValues, but randomUUID may be unavailable.
  await p.evaluate(()=>Object.defineProperty(crypto,'randomUUID',{value:undefined,configurable:true}));
  await p.getByRole('button',{name:'确认恢复并刷新',exact:true}).click();
  await p.waitForFunction(()=>localStorage.getItem('english-learning-v1')===null && Boolean(localStorage.getItem('english-grammar-restore-epoch-v1')));
  await q.getByRole('button',{name:'继续下一题',exact:true}).click();await q.locator('.workspace input[type=radio]').first().check();
  await q.evaluate(old=>{Storage.prototype.getItem=function(key){if(key==='english-learning-v1')return JSON.stringify(old);if(key==='english-grammar-restore-epoch-v1')return null;return window.originalGrammarGet.call(this,key);};},retried);
  await q.getByRole('button',{name:'确认答案',exact:true}).click();await q.locator('.workspace .feedback').waitFor();
  const fresh=await q.evaluate(()=>{Storage.prototype.getItem=window.originalGrammarGet;return JSON.parse(localStorage.getItem('english-learning-v1'));});
  assert.equal(fresh.attempts.length,1);assert.ok(!retried.attempts.some(old=>old.id===fresh.attempts[0].id));
  assert.deepEqual(errors,[]);results.push({engine:engine.name(),staleReadMerged:true,abortRolledBack:true,retryAttempts:3,restoreWithoutRandomUUID:true,oldGenerationIgnored:true});
 }finally{await browser.close();}
}
fs.mkdirSync('tmp/browser',{recursive:true});fs.writeFileSync('tmp/browser/grammar-stale-storage-result.json',JSON.stringify({at:new Date().toISOString(),results},null,2));
console.log('专项事务保存通过：Chrome/WebKit旧镜像读、无Web Locks追加、异步事务中止回滚与稳定重试。');
