import assert from 'node:assert/strict';
import fs from 'node:fs';
import {chromium,webkit} from 'playwright';
const base=process.env.TEST_BASE_URL||'http://localhost:3100', tasks=JSON.parse(fs.readFileSync('src/modules/learning/sentence-expression-content.json','utf8')).tasks,results=[];
for(const engine of [chromium,webkit]){
 const browser=await engine.launch(engine===chromium?{channel:process.env.PLAYWRIGHT_CHANNEL||'chrome'}:{});
 try{
  const context=await browser.newContext({viewport:{width:320,height:740}}),p=await context.newPage(),q=await context.newPage(),host=await context.newPage(),errors=[];
  for(const page of [p,q,host])page.on('pageerror',error=>errors.push(error.message));
  await Promise.all([p,q,host].map(page=>page.goto(base)));
  const form=page=>page.getByRole('region',{name:'整句改写练习'});
  const read=()=>host.evaluate(()=>JSON.parse(localStorage.getItem('english-sentences-v1')||'{"attempts":[]}'));
  async function enter(page){await page.getByRole('button',{name:'能力训练',exact:true}).click();await page.getByRole('button',{name:'开始整句改写',exact:true}).click();await form(page).getByLabel('选择练习',{exact:true}).waitFor();}
  async function choose(page,index){await form(page).getByLabel('选择练习',{exact:true}).selectOption(String(index));await form(page).getByLabel('改写后的完整句子',{exact:true}).fill(tasks[index].modelAnswer);}
  async function hold(){await host.evaluate(()=>{void navigator.locks.request('english-sentences:guest',()=>new Promise(resolve=>window.releaseSentence=resolve));});await host.waitForFunction(()=>typeof window.releaseSentence==='function');}
  async function release(){await host.evaluate(()=>{window.releaseSentence();window.releaseSentence=null;});}
  const submit=page=>form(page).getByRole('button',{name:'检查并保存句子',exact:true}).click();
  const feedback=page=>form(page).getByRole('heading',{name:'与参考句吻合',exact:true}).waitFor();
  for(const page of[p,q]){await enter(page);await choose(page,0);await page.evaluate(()=>{window.sentenceCommits=[];window.addEventListener('english-learning-change',()=>{const raw=localStorage.getItem('english-sentences-v1');if(raw)window.sentenceCommits.push(JSON.parse(raw));});});}
  await hold();await Promise.all([p,q].map(submit));
  for(const page of[p,q]){await form(page).getByText('正在保存句子…',{exact:true}).waitFor();assert.equal(await form(page).getByLabel('改写后的完整句子',{exact:true}).isDisabled(),true);assert.equal(await form(page).getByLabel('选择练习',{exact:true}).isDisabled(),true);assert.equal(await form(page).locator('.sentence-feedback').count(),0);await form(page).locator('form').evaluate(form=>{form.requestSubmit();form.requestSubmit();});}
  assert.equal((await read()).attempts.length,0);await release();await Promise.all([p,q].map(feedback));
  await host.waitForFunction(()=>JSON.parse(localStorage.getItem('english-sentences-v1')||'{"attempts":[]}').attempts.length===2);
  const two=await read();assert.equal(new Set(two.attempts.map(a=>a.id)).size,2);assert.equal(two.attempts.filter(a=>a.assisted).length,1);
  const commits=(await Promise.all([p,q].map(page=>page.evaluate(()=>window.sentenceCommits)))).flat();assert.ok(commits.some(s=>s.attempts.length===1));assert.ok(commits.some(s=>s.attempts.length===2));for(const s of commits.filter(s=>s.attempts.length===2))assert.deepEqual(new Set(s.attempts.map(a=>a.id)),new Set(two.attempts.map(a=>a.id)));
  // A renderer cannot discard canonical facts by reading a stale/missing mirror.
  await choose(p,1);await p.evaluate(()=>{window.nativeGet=Storage.prototype.getItem;Storage.prototype.getItem=function(key){return key==='english-sentences-v1'?null:window.nativeGet.call(this,key);};});await submit(p);await feedback(p);await p.evaluate(()=>{Storage.prototype.getItem=window.nativeGet;});assert.equal((await read()).attempts.length,3);
  // Abort after IDB put success: database and mirror must both retain three facts.
  await choose(p,2);await p.evaluate(()=>{window.nativePut=IDBObjectStore.prototype.put;window.abortSentences=true;IDBObjectStore.prototype.put=function(value,key){const request=window.nativePut.call(this,value,key);if(window.abortSentences&&Array.isArray(key)&&key[0]==='sentence-expression'){window.abortSentences=false;request.addEventListener('success',()=>this.transaction.abort());}return request;};});
  await submit(p);await form(p).getByText('本次句子记录尚未保存，请重试；当前输入仍保留。',{exact:true}).waitFor();assert.equal((await read()).attempts.length,3);assert.equal(await form(p).locator('.sentence-feedback').count(),0);await p.evaluate(()=>{IDBObjectStore.prototype.put=window.nativePut;});await submit(p);await feedback(p);assert.equal((await read()).attempts.length,4);
  // Leaving while queued cannot create a hidden attempt.
  await choose(p,3);await hold();await submit(p);await form(p).getByText('正在保存句子…',{exact:true}).waitFor();await form(p).getByRole('button',{name:'返回能力训练',exact:true}).click();await release();await p.getByRole('button',{name:'开始整句改写',exact:true}).waitFor();assert.equal((await read()).attempts.length,4);
  // Account change must hide the previous identity's pending input and result.
  await choose(q,4);await hold();await submit(q);await form(q).getByText('正在保存句子…',{exact:true}).waitFor();await host.evaluate(()=>localStorage.setItem('english-local-owner-v1','sentence-other'));await release();await form(q).getByRole('alert').waitFor();assert.equal(await form(q).getByText(tasks[4].modelAnswer,{exact:true}).count(),0);assert.equal(await form(q).locator('textarea').count(),0);assert.equal((await read()).attempts.length,4);await host.evaluate(()=>localStorage.removeItem('english-local-owner-v1'));
  // Without native locks IDB still serializes read-modify-write transactions.
  await form(q).getByRole('button',{name:'返回能力训练',exact:true}).click();await q.getByRole('button',{name:'开始整句改写',exact:true}).click();await form(q).getByLabel('选择练习',{exact:true}).waitFor();await choose(q,4);await q.evaluate(()=>Object.defineProperty(navigator,'locks',{value:undefined,configurable:true}));await submit(q);await feedback(q);assert.equal((await read()).attempts.length,5);
  // An explicit old eight-key backup clears the new row; a stale page cannot resurrect it.
  await p.getByRole('button',{name:'我的进步',exact:true}).click();await p.getByText('学习数据与备份',{exact:true}).click();await p.locator('input[type=file]').setInputFiles({name:'old-eight-key.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify({version:1,exportedAt:new Date().toISOString(),data:{}}))});await p.getByRole('button',{name:'确认恢复并刷新',exact:true}).click();await q.getByText('记录已被恢复版本替换，请重新确认；当前输入仍保留。',{exact:true}).waitFor();await choose(q,5);await submit(q);await feedback(q);const after=await read();assert.equal(after.attempts.length,1);assert.equal(after.attempts[0].text,tasks[5].modelAnswer);
  assert.deepEqual(errors,[]);results.push({engine:engine.name(),concurrentFactsPreserved:true,staleMirrorSafe:true,transactionAbortRollback:true,queuedExit:true,ownerChangePrivate:true,noLocksFallback:true,oldBackupNoResurrection:true});
 }finally{await browser.close();}
}
fs.writeFileSync('tmp/browser/sentence-concurrency-result.json',JSON.stringify({at:new Date().toISOString(),results},null,2));console.log('整句并发通过：双页事实追加、帮助保守标记、过期镜像、事务中断回滚、退出取消、身份隔离、无锁回退及旧备份不复活。');
