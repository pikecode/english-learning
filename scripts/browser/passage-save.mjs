import assert from 'node:assert/strict';
import fs from 'node:fs';
import {chromium} from 'playwright';
const browser=await chromium.launch({channel:process.env.PLAYWRIGHT_CHANNEL || 'chrome'});
try{
 const context=await browser.newContext({viewport:{width:320,height:740}});
 const base=process.env.TEST_BASE_URL || 'http://localhost:3100';
 const p=await context.newPage(),q=await context.newPage(),r=await context.newPage();
 await p.goto(base);await q.goto(base);await r.goto(base);
 async function cursor(page,id,stage,index=0){
  await page.evaluate(({id,stage,index})=>localStorage.setItem('english-passage-cursor',JSON.stringify({passageId:id,sentenceIndex:index,stage,revealed:false,firstWord:false})),{id,stage,index});
  await page.reload();await page.getByRole('button',{name:'接着上次学',exact:true}).click();
 }
 const rawOn=page=>page.evaluate(()=>localStorage.getItem('english-passages-v1'));
 const raw=()=>rawOn(p);
 async function observeWriter(page){const expected=await rawOn(page);await p.waitForFunction(expected=>localStorage.getItem('english-passages-v1')===expected,expected);return expected;}
 await p.evaluate(()=>{localStorage.setItem('english-passages-v1',JSON.stringify({version:1,progress:{}}));localStorage.removeItem('english-passage-checks');});
 await cursor(p,'whose-bags',3,0);await cursor(q,'whose-bags',3,1);
 for(const page of[p,q])await page.evaluate(()=>{window.passageWrites=[];const native=Storage.prototype.setItem;Storage.prototype.setItem=function(key,value){if(key==='english-passages-v1')window.passageWrites.push({before:JSON.parse(localStorage.getItem(key)),next:JSON.parse(value)});return native.call(this,key,value);};});
 await r.evaluate(()=>{window.releaseInitialPassage=null;void navigator.locks.request('english-passages:guest',()=>new Promise(resolve=>{window.releaseInitialPassage=resolve;}));});
 await r.waitForFunction(()=>typeof window.releaseInitialPassage==='function');
 await Promise.all([p,q].map(page=>page.getByRole('button',{name:'我背完了，学习下一句',exact:true}).click()));
 for(const page of[p,q])await page.getByText('正在保存这一步…',{exact:true}).waitFor();
 const mergedRecall=()=>Object.keys(JSON.parse(localStorage.getItem('english-passages-v1')??'null')?.progress?.['whose-bags']?.recalled??{}).length===2;
 assert.equal(await p.evaluate(mergedRecall),false,'排队期间尚无课程记录，应继续等待而不抛出空值异常');
 const waiting=p.waitForFunction(mergedRecall);
 await r.evaluate(()=>window.releaseInitialPassage());await waiting;
 const writes=(await Promise.all([p,q].map(page=>page.evaluate(()=>window.passageWrites)))).flat().sort((a,b)=>Object.keys(a.next.progress['whose-bags'].recalled).length-Object.keys(b.next.progress['whose-bags'].recalled).length);
 fs.mkdirSync('tmp/browser',{recursive:true});fs.writeFileSync('tmp/browser/passage-save-concurrency-observation.json',JSON.stringify({at:new Date().toISOString(),writes},null,2));
 assert.deepEqual(writes.map(write=>Object.keys(write.next.progress['whose-bags'].recalled).length),[1,2]);
 assert.deepEqual(writes[1].before,writes[0].next,'第二个实际写入必须保留第一份已保存状态');
 let state=JSON.parse(await raw());assert.deepEqual(state.progress['whose-bags'].recalled,{'0':'independent','1':'independent'});
 await cursor(r,'packing-trip',3,0);
 await r.getByRole('button',{name:'我背完了，学习下一句',exact:true}).click();
 await r.waitForFunction(()=>JSON.parse(localStorage.getItem('english-passages-v1')??'null')?.progress?.['packing-trip']?.recalled?.['0']==='independent');
 await observeWriter(r);
 state=JSON.parse(await raw());assert.equal(Object.keys(state.progress).length,2);assert.equal(Object.keys(state.progress['whose-bags'].recalled).length,2);
 // A failed stage save preserves both the current step and all older evidence.
 await cursor(r,'whose-bags',3,2);const before=await raw();
 await r.evaluate(()=>{window.originalPassageSet=Storage.prototype.setItem;Storage.prototype.setItem=function(key,value){if(key==='english-passages-v1')throw new DOMException('quota','QuotaExceededError');return window.originalPassageSet.call(this,key,value);};});
 await r.getByRole('button',{name:'我背完了，学习下一句',exact:true}).click();
 await r.getByText('本次进度尚未保存，请重试；仍停留在当前步骤。',{exact:true}).waitFor();
 assert.equal(await rawOn(r),before);assert.equal(await raw(),before);await r.getByRole('button',{name:'我背完了，学习下一句',exact:true}).waitFor();
 await r.evaluate(()=>{Storage.prototype.setItem=window.originalPassageSet;});
 await r.getByRole('button',{name:'我背完了，学习下一句',exact:true}).click();
 await r.waitForFunction(()=>JSON.parse(localStorage.getItem('english-passages-v1')??'null')?.progress?.['whose-bags']?.recalled?.['2']==='independent');
 await observeWriter(r);
 // A correct comprehension answer is not shown as finished before both writes succeed.
 await cursor(r,'whose-bags',5,3);
 await r.evaluate(()=>{localStorage.setItem('english-passage-checks',JSON.stringify([{passageId:'packing-trip',at:new Date().toISOString(),firstCorrect:false}]));window.checkAttemptIds=[];window.originalPassageSet=Storage.prototype.setItem;Storage.prototype.setItem=function(key,value){if(key==='english-passage-checks'){const events=JSON.parse(value);const last=events.at(-1);if(last?.id)window.checkAttemptIds.push(last.id);}if(key==='english-passages-v1')throw new DOMException('quota','QuotaExceededError');return window.originalPassageSet.call(this,key,value);};});
 const beforeCheck=await raw(),oldChecks=await r.evaluate(()=>localStorage.getItem('english-passage-checks'));
 await r.getByLabel('她的',{exact:true}).check();await r.getByRole('button',{name:'检查答案',exact:true}).click();
 await r.getByText('本次进度尚未保存，请重试；仍停留在当前步骤。',{exact:true}).waitFor();
 assert.equal(await r.getByRole('button',{name:'完成今天的学习',exact:true}).count(),0);
 assert.equal(await rawOn(r),beforeCheck);assert.equal(await raw(),beforeCheck);assert.equal(await r.evaluate(()=>localStorage.getItem('english-passage-checks')),oldChecks);
 await r.evaluate(()=>{Storage.prototype.setItem=window.originalPassageSet;window.originalPassageSet=Storage.prototype.setItem;Storage.prototype.setItem=function(key,value){if(key==='english-passage-checks'){const event=JSON.parse(value).at(-1);if(event?.id)window.checkAttemptIds.push(event.id);}return window.originalPassageSet.call(this,key,value);};});
 await r.getByRole('button',{name:'检查答案',exact:true}).click();await r.getByRole('button',{name:'完成今天的学习',exact:true}).waitFor();
 await observeWriter(r);
 const checkIds=await r.evaluate(()=>window.checkAttemptIds);assert.equal(checkIds.length,2);assert.equal(checkIds[0],checkIds[1]);
 assert.equal(await r.evaluate(()=>JSON.parse(localStorage.getItem('english-passage-checks')).length),2);
 await r.evaluate(()=>{Storage.prototype.setItem=window.originalPassageSet;});
 // Queued writes are discarded after leaving a course, including re-entering it.
 assert.equal(await q.evaluate(()=>Boolean(navigator.locks)),true);
 await cursor(r,'whose-bags',4,3);
 await q.evaluate(()=>{void navigator.locks.request('english-passages:guest',()=>new Promise(resolve=>{window.releasePassageLock=resolve;}));});
 await q.waitForFunction(()=>typeof window.releasePassageLock==='function');
 const beforeCancel=await raw();await r.getByRole('button',{name:'还不会，先看完整句',exact:true}).click();
 await r.getByText('正在保存这一步…',{exact:true}).waitFor();
 await r.getByRole('button',{name:'结束本次学习',exact:true}).click();
 await r.getByRole('button',{name:'接着上次学',exact:true}).click();
 await q.evaluate(()=>window.releasePassageLock());
 await r.getByText('学习页面或账号已变化，本次未保存，请重新进入课程。',{exact:true}).waitFor();
 assert.equal(await raw(),beforeCancel);assert.equal(await r.getByRole('complementary',{name:'换词提示'}).count(),0);
 // An owner change while a write waits for the lock cannot save old-course data.
 await q.evaluate(()=>{window.releasePassageLock=null;void navigator.locks.request('english-passages:guest',()=>new Promise(resolve=>{window.releasePassageLock=resolve;}));});
 await q.waitForFunction(()=>typeof window.releasePassageLock==='function');
 await r.getByRole('button',{name:'还不会，先看完整句',exact:true}).click();
 await r.getByText('正在保存这一步…',{exact:true}).waitFor();
 await r.evaluate(()=>localStorage.setItem('english-local-owner-v1','other-owner'));
 await q.evaluate(()=>window.releasePassageLock());
 await r.getByText('学习页面或账号已变化，本次未保存，请重新进入课程。',{exact:true}).waitFor();
 assert.equal(await raw(),beforeCancel);
 await r.evaluate(()=>localStorage.removeItem('english-local-owner-v1'));
 // The no-lock fallback still reads latest data before saving a delta.
 await cursor(r,'whose-bags',3,3);
 await r.evaluate(()=>Object.defineProperty(navigator,'locks',{value:undefined,configurable:true}));
 await r.getByRole('button',{name:'我背完了，试着换词',exact:true}).click();
 await r.getByRole('heading',{name:'试着换一种说法',exact:true}).waitFor();
 await observeWriter(r);
 state=JSON.parse(await raw());assert.deepEqual(Object.keys(state.progress['whose-bags'].recalled).sort(),['0','1','2','3']);
 // Corrupt records stay intact and do not become zero-goal progress.
 await r.evaluate(()=>localStorage.setItem('english-passages-v1','{broken'));
 await observeWriter(r);
 await cursor(r,'whose-bags',4,3);await r.locator('.passage-section').getByRole('alert').waitFor();
 await r.getByRole('button',{name:'还不会，先看完整句',exact:true}).click();
 await r.getByText('短文记录格式异常，请先导出备份核对。',{exact:true}).waitFor();
 assert.equal(await raw(),'{broken');assert.equal(await r.getByRole('complementary',{name:'换词提示'}).count(),0);
 assert.equal(await r.locator('.passage-section .goal-panel').isVisible(),false);
 await r.evaluate(before=>{localStorage.setItem('english-passages-v1',before);localStorage.setItem('english-passage-checks','{bad-checks');},beforeCancel);
 await observeWriter(r);
 await cursor(r,'whose-bags',5,3);const beforeBadHistory=await raw();
 await r.getByLabel('她的',{exact:true}).check();await r.getByRole('button',{name:'检查答案',exact:true}).click();
 await r.getByText('理解检查记录格式异常，请先导出备份核对。',{exact:true}).waitFor();
 assert.equal(await raw(),beforeBadHistory);assert.equal(await r.evaluate(()=>localStorage.getItem('english-passage-checks')),'{bad-checks');
 assert.equal(await r.getByRole('button',{name:'完成今天的学习',exact:true}).count(),0);
 assert.equal(await r.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
 console.log('短文保存通过：双页面同篇不同句合并、异篇保留、失败不前进、理解检查回滚与稳定ID重试、排队期间退出再入/身份变化取消、无锁回退、损坏记录不覆盖/不冒充零进度及320px。');
}finally{await browser.close();}
