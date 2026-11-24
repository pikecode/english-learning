import assert from 'node:assert/strict';
import fs from 'node:fs';
import {chromium} from 'playwright';
const base=process.env.TEST_BASE_URL||'http://localhost:3100';
const browser=await chromium.launch({channel:process.env.PLAYWRIGHT_CHANNEL||'chrome'});
try{
 const context=await browser.newContext({viewport:{width:320,height:740}});
 const p=await context.newPage(),q=await context.newPage(),host=await context.newPage();
 const errors=[];for(const page of [p,q,host])page.on('pageerror',e=>errors.push(e.message));
 await Promise.all([p,q,host].map(page=>page.goto(base)));
 for(const page of[p,q])await page.evaluate(()=>{window.__grammarWrites=[];const native=Storage.prototype.setItem;Storage.prototype.setItem=function(key,value){if(key==='english-learning-v1')window.__grammarWrites.push({before:JSON.parse(localStorage.getItem(key)||'{"attempts":[]}'),next:JSON.parse(value)});return native.call(this,key,value);};});
 const read=()=>host.evaluate(()=>JSON.parse(localStorage.getItem('english-learning-v1')||'{"version":1,"attempts":[],"progress":{}}'));
 async function observeWriter(page){const expected=await page.evaluate(()=>localStorage.getItem('english-learning-v1'));await host.waitForFunction(expected=>localStorage.getItem('english-learning-v1')===expected,expected);}
 const cursor=page=>page.evaluate(()=>JSON.parse(localStorage.getItem('english-grammar-session-v1')));
 async function enter(page){await page.getByRole('button',{name:'我的进步',exact:true}).click();await page.getByRole('button',{name:'基础诊断 · 6 题',exact:true}).click();await page.getByRole('heading',{name:'名词单复数',exact:true}).waitFor();}
 async function hold(){await host.evaluate(()=>{window.releaseGrammar=null;void navigator.locks.request('english-grammar:guest',()=>new Promise(resolve=>{window.releaseGrammar=resolve;}));});await host.waitForFunction(()=>typeof window.releaseGrammar==='function');}
 const release=()=>host.evaluate(()=>window.releaseGrammar());
 for(const page of [p,q]){await enter(page);await page.locator('.workspace input[type=radio]').first().check();}
 await hold();await Promise.all([p,q].map(page=>page.getByRole('button',{name:'确认答案',exact:true}).click()));
 for(const page of [p,q]){await page.getByText('正在保存专项记录…',{exact:true}).waitFor();assert.equal(await page.locator('.workspace input[type=radio]').first().isDisabled(),true);assert.equal(await page.locator('.workspace .feedback').count(),0);await page.getByRole('button',{name:'确认答案',exact:true}).evaluate(button=>{button.click();button.click();});}
 assert.equal((await read()).attempts.length,0);await release();for(const page of [p,q])await page.locator('.workspace .feedback').waitFor();
 const observed=(await read()).attempts.length;
 const concurrent=await Promise.all([p,q,host].map(page=>page.evaluate(()=>({state:JSON.parse(localStorage.getItem('english-learning-v1')),writes:window.__grammarWrites}))));
 fs.mkdirSync('tmp/browser',{recursive:true});fs.writeFileSync('tmp/browser/grammar-save-concurrency-observation.json',JSON.stringify({at:new Date().toISOString(),observed,concurrent},null,2));
 // Verify actual writes first. Waiting for observer propagation cannot hide a
 // lost update: [1,1] or a missing prior attempt must fail immediately.
 const writes=concurrent.slice(0,2).flatMap(value=>value.writes).sort((a,b)=>a.next.attempts.length-b.next.attempts.length);
 assert.deepEqual(writes.map(write=>write.next.attempts.length),[1,2]);
 // A stale mirror may differ from the authoritative database. The actual
 // second payload must still include both facts; [1,1] remains a failure.
 assert.ok(writes[1].next.attempts.some(attempt=>attempt.id===writes[0].next.attempts[0].id));
 for(const page of[p,q,host])await page.waitForFunction(()=>JSON.parse(localStorage.getItem('english-learning-v1')??'null')?.attempts?.length===2);
 assert.equal((await read()).attempts.length,2);
 assert.equal(new Set((await read()).attempts.map(a=>a.id)).size,2);
 await q.getByRole('button',{name:'返回学习地图',exact:true}).click();
 await p.getByRole('button',{name:'继续下一题',exact:true}).click();await p.locator('.workspace input[type=radio]').first().check();
 await p.evaluate(()=>{window.grammarSet=Storage.prototype.setItem;window.grammarAttempts=[];Storage.prototype.setItem=function(key,value){if(key==='english-learning-v1'){window.grammarAttempts.push(JSON.parse(value).attempts.at(-1));throw new DOMException('quota','QuotaExceededError');}return window.grammarSet.call(this,key,value);};});
 await p.getByRole('button',{name:'确认答案',exact:true}).click();await p.getByText('本次专项记录尚未保存，请重试；当前选择仍保留。',{exact:true}).waitFor();assert.equal((await read()).attempts.length,2);assert.equal(await p.locator('.workspace .feedback').count(),0);assert.equal(await p.locator('.workspace input[type=radio]').first().isChecked(),true);
 await p.evaluate(()=>{Storage.prototype.setItem=function(key,value){if(key==='english-learning-v1')window.grammarAttempts.push(JSON.parse(value).attempts.at(-1));return window.grammarSet.call(this,key,value);};});
 await p.getByRole('button',{name:'确认答案',exact:true}).click();await p.locator('.workspace .feedback').waitFor();const attempts=await p.evaluate(()=>window.grammarAttempts);assert.equal(attempts.length,2);assert.deepEqual(attempts[0],attempts[1]);await observeWriter(p);assert.equal((await read()).attempts.length,3);await p.evaluate(()=>{Storage.prototype.setItem=window.grammarSet;});
 // Leaving cancels an already queued diagnostic record.
 await p.getByRole('button',{name:'继续下一题',exact:true}).click();await p.locator('.workspace input[type=radio]').first().check();await hold();await p.getByRole('button',{name:'确认答案',exact:true}).click();await p.getByText('正在保存专项记录…',{exact:true}).waitFor();await p.getByRole('button',{name:'返回学习地图',exact:true}).click();await p.getByText('正在保存专项记录…',{exact:true}).waitFor({state:'hidden'});await release();assert.equal((await read()).attempts.length,3);
 // Practice's final result must also wait for persistence.
 await p.getByRole('button',{name:'词汇语法专项练习',exact:true}).click();
 await p.waitForFunction(()=>JSON.parse(localStorage.getItem("english-grammar-session-v1")||"null")?.session.mode==="practice");
 let session=await cursor(p);
 for(let index=0;index<session.session.questions.length;index++){
  const question=session.session.questions[index];await p.getByRole('group',{name:question.prompt,exact:true}).waitFor();await p.locator('.workspace input[type=radio]').nth(question.answer).check();
  if(index===session.session.questions.length-1){await hold();await p.getByRole('button',{name:'确认答案',exact:true}).click();await p.getByText('正在保存专项记录…',{exact:true}).waitFor();assert.equal((await read()).attempts.length,3);assert.equal(await p.getByRole('button',{name:'查看学习结果',exact:true}).count(),0);assert.equal(await p.getByRole('button',{name:'给我一点提示',exact:true}).isDisabled(),true);await release();}
  else await p.getByRole('button',{name:'确认答案',exact:true}).click();
  await p.locator('.workspace .feedback').waitFor();
  await p.getByRole('button',{name:index===session.session.questions.length-1?'查看学习结果':'继续下一题',exact:true}).click();
 }
 await p.getByRole('heading',{name:'这次练习全部答对',exact:true}).waitFor();await observeWriter(p);assert.equal((await read()).attempts.length,4);
 await p.getByRole('button',{name:'回到学习地图',exact:true}).click();
 const valid=await read();await host.evaluate(()=>localStorage.setItem('english-learning-v1','{broken'));
 await p.getByRole('alert').filter({hasText:'专项记录暂时无法读取'}).waitFor();assert.equal(await p.getByRole('button',{name:'基础诊断 · 6 题',exact:true}).isDisabled(),true);assert.equal(await p.getByRole('region',{name:'学习进度',exact:true}).count(),0);assert.equal(await p.evaluate(()=>localStorage.getItem('english-learning-v1')),'{broken');
 await host.evaluate(valid=>localStorage.setItem('english-learning-v1',JSON.stringify(valid)),valid);await p.getByRole('alert').filter({hasText:'专项记录暂时无法读取'}).waitFor({state:'hidden'});
 const current=await(await p.request.get(`${base}/api/learning-backup`)).json();const saved=await p.request.put(`${base}/api/learning-backup`,{headers:{Origin:new URL(base).origin},data:{revision:current.revision,expectedScope:current.scope,data:{'english-learning-v1':JSON.stringify(valid)}}});assert.ok(saved.ok(),await saved.text());
 const server=await(await p.request.get(`${base}/api/learning-backup`)).json();assert.deepEqual(JSON.parse(server.data['english-learning-v1']),valid);
 const invalid={...valid,attempts:[...valid.attempts,{...valid.attempts[0],hinted:!valid.attempts[0].hinted}]};const rejected=await p.request.put(`${base}/api/learning-backup`,{headers:{Origin:new URL(base).origin},data:{revision:server.revision,expectedScope:server.scope,data:{'english-learning-v1':JSON.stringify(invalid)}}});assert.equal(rejected.status(),400);assert.equal((await(await p.request.get(`${base}/api/learning-backup`)).json()).revision,server.revision);
 // Account changes and a blocked lock cannot advance the current diagnostic.
 await q.getByRole('button',{name:'基础诊断 · 6 题',exact:true}).click();await q.locator('.workspace input[type=radio]').first().check();
 await hold();await q.getByRole('button',{name:'确认答案',exact:true}).click();await q.getByText('正在保存专项记录…',{exact:true}).waitFor();await host.evaluate(()=>localStorage.setItem('english-local-owner-v1','changed-owner'));await release();
 await q.getByText('本次专项记录尚未保存，请重试；当前选择仍保留。',{exact:true}).waitFor();assert.equal((await read()).attempts.length,4);await host.evaluate(()=>localStorage.removeItem('english-local-owner-v1'));
 await hold();await q.getByRole('button',{name:'确认答案',exact:true}).click();await q.getByText('正在保存专项记录…',{exact:true}).waitFor();await q.getByText('本次专项记录尚未保存，请重试；当前选择仍保留。',{exact:true}).waitFor();assert.equal((await read()).attempts.length,4);await release();
 await host.evaluate(()=>localStorage.setItem('english-learning-v1','{broken'));await q.getByRole('button',{name:'确认答案',exact:true}).click();await q.getByRole('alert').filter({hasText:'专项记录暂时无法读取'}).waitFor();assert.equal(await q.locator('.workspace .feedback').count(),0);assert.equal(await q.locator('.workspace input[type=radio]').first().isChecked(),true);assert.equal(await q.evaluate(()=>localStorage.getItem('english-learning-v1')),'{broken');
 await host.evaluate(valid=>localStorage.setItem('english-learning-v1',JSON.stringify(valid)),valid);await q.evaluate(()=>Object.defineProperty(navigator,'locks',{value:undefined,configurable:true}));await q.getByRole('button',{name:'确认答案',exact:true}).click();await q.locator('.workspace .feedback').waitFor();await observeWriter(q);assert.equal((await read()).attempts.length,5);
 assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);assert.deepEqual(errors,[]);
 console.log('专项保存通过：双页诊断追加、保存前无反馈、输入冻结、防重复、配额稳定事实重试、退出取消、练习末题保存后结果、损坏不冒充零及修复恢复、身份/超时/无锁回退、已开任务损坏拒绝、服务端冲突拒绝与320px。');
}finally{await browser.close();}
