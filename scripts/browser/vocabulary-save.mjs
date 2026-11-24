import assert from 'node:assert/strict';
import {chromium} from 'playwright';
const base=process.env.TEST_BASE_URL||'http://localhost:3100';
const browser=await chromium.launch({channel:process.env.PLAYWRIGHT_CHANNEL||'chrome'});
try{
 const context=await browser.newContext({viewport:{width:320,height:740}});
 const p=await context.newPage(),q=await context.newPage(),host=await context.newPage();
 const errors=[];for(const page of [p,q,host])page.on('pageerror',error=>errors.push(error.message));
 await Promise.all([p,q,host].map(page=>page.goto(base)));
 const seed={i:{status:'learning',at:'2026-01-01T00:00:00Z',dueAt:'2026-01-02T00:00:00Z',level:0,reviews:[]},like:{status:'learning',at:'2026-01-02T00:00:00Z',dueAt:'2026-01-03T00:00:00Z',level:0,reviews:[]}};
 await host.evaluate(seed=>localStorage.setItem('english-vocabulary-v1',JSON.stringify(seed)),seed);
 async function enter(page){await page.getByRole('button',{name:'开始复习 · 最多 5 词',exact:true}).click();await page.getByRole('heading',{name:'i',exact:true}).waitFor();}
 async function hold(){await host.evaluate(()=>{window.releaseVocabulary=null;void navigator.locks.request('english-vocabulary:guest',()=>new Promise(resolve=>{window.releaseVocabulary=resolve;}));});await host.waitForFunction(()=>typeof window.releaseVocabulary==='function');}
 const release=()=>host.evaluate(()=>window.releaseVocabulary());
 const read=()=>host.evaluate(()=>JSON.parse(localStorage.getItem('english-vocabulary-v1')));
 for(const page of [p,q])await enter(page);
 const wrong=await q.locator('.word-check-choice').allTextContents();
 await hold();await p.getByRole('button',{name:'我',exact:true}).click();await q.locator('.word-check-choice').nth(wrong.findIndex(meaning=>meaning!=='我')).click();
 for(const page of [p,q]){await page.getByText('正在保存这一步…',{exact:true}).waitFor();assert.equal(await page.locator('.word-check-choice').first().isDisabled(),true);assert.equal(await page.locator('[aria-label="词汇到期复习"] .feedback').count(),0);}
 assert.equal((await read()).i.reviews.length,0);await release();
 await p.getByRole('heading',{name:'记住了，做得好',exact:true}).waitFor();await q.getByRole('heading',{name:'再巩固一下这个词',exact:true}).waitFor();
 const parallel=await read();assert.equal(parallel.i.reviews.length,2);assert.equal(new Set(parallel.i.reviews.map(r=>r.id)).size,2);assert.ok(parallel.like);
 await p.getByRole('button',{name:'继续下一个词',exact:true}).click();await p.getByRole('heading',{name:'like',exact:true}).waitFor();
 await p.evaluate(()=>{window.originalVocabSet=Storage.prototype.setItem;window.vocabAttempts=[];Storage.prototype.setItem=function(key,value){if(key==='english-vocabulary-v1'){window.vocabAttempts.push(JSON.parse(value).like.reviews.at(-1).id);throw new DOMException('quota','QuotaExceededError');}return window.originalVocabSet.call(this,key,value);};});
 await p.getByRole('button',{name:'喜欢',exact:true}).click();await p.getByText('本次词汇记录尚未保存，请重试；仍停留在当前词。',{exact:true}).waitFor();
 assert.equal((await read()).like.reviews.length,0);assert.equal(await p.locator('[aria-label="词汇到期复习"] .feedback').count(),0);assert.equal(await p.getByRole('button',{name:'查看复习结果',exact:true}).count(),0);
 await p.evaluate(()=>{Storage.prototype.setItem=function(key,value){if(key==='english-vocabulary-v1')window.vocabAttempts.push(JSON.parse(value).like.reviews.at(-1).id);return window.originalVocabSet.call(this,key,value);};});
 await p.getByRole('button',{name:'喜欢',exact:true}).click();await p.getByRole('heading',{name:'记住了，做得好',exact:true}).waitFor();
 const attempts=await p.evaluate(()=>window.vocabAttempts);assert.equal(attempts.length,2);assert.equal(attempts[0],attempts[1]);assert.equal((await read()).like.reviews.length,1);await p.evaluate(()=>{Storage.prototype.setItem=window.originalVocabSet;});
 await p.getByRole('button',{name:'查看复习结果',exact:true}).click();await p.getByRole('heading',{name:'2 个词，独立答对 2 个',exact:true}).waitFor();
 // Exit cancels a queued review and does not manufacture a third review.
 await q.getByRole('button',{name:'继续下一个词',exact:true}).click();await q.getByRole('heading',{name:'like',exact:true}).waitFor();await hold();await q.getByRole('button',{name:'喜欢',exact:true}).click();await q.getByText('正在保存这一步…',{exact:true}).waitFor();await q.getByRole('button',{name:'结束本次复习',exact:true}).click();await q.getByText('正在保存这一步…',{exact:true}).waitFor({state:'hidden'});await release();assert.equal((await read()).like.reviews.length,1);
 // A damaged profile stays byte-for-byte intact; repairing it in another page re-enables learning.
 await host.evaluate(()=>localStorage.setItem('english-vocabulary-v1','{broken'));
 await q.getByRole('alert').filter({hasText:'词汇记录暂时无法读取'}).waitFor();
 assert.equal(await q.getByRole('button',{name:'开始复习 · 最多 5 词',exact:true}).count(),0);
 await q.getByText('查看短文和学习记录',{exact:true}).click();await q.locator('.passage-grid article').filter({has:q.getByRole('heading',{name:'加入学校球队',exact:true})}).getByRole('button',{name:'学习这篇',exact:true}).click();await q.getByRole('heading',{name:'I',exact:true}).waitFor();await q.getByRole('button',{name:'读一遍，继续',exact:true}).click();await q.getByText('本次词汇记录尚未保存，请重试；仍停留在当前词。',{exact:true}).waitFor();assert.equal(await q.evaluate(()=>localStorage.getItem('english-vocabulary-v1')),'{broken');await q.getByRole('heading',{name:'I',exact:true}).waitFor();
 await host.evaluate(seed=>localStorage.setItem('english-vocabulary-v1',JSON.stringify(seed)),seed);
 await q.getByRole('alert').filter({hasText:'词汇记录暂时无法读取'}).waitFor({state:'hidden'});
 await q.getByRole('button',{name:'读一遍，继续',exact:true}).click();await q.getByRole('heading',{name:'like',exact:true}).waitFor();assert.ok((await read()).like);
 // A queued preteach action must reject an identity change; timeout retains the same word.
 await hold();await q.getByRole('button',{name:'读一遍，继续',exact:true}).click();await q.getByText('正在保存这一步…',{exact:true}).waitFor();
 await host.evaluate(()=>localStorage.setItem('english-local-owner-v1','changed-owner'));await release();
 await q.getByText('本次词汇记录尚未保存，请重试；仍停留在当前词。',{exact:true}).waitFor();await q.getByRole('heading',{name:'like',exact:true}).waitFor();
 assert.equal((await read()).like.at,seed.like.at);await host.evaluate(()=>localStorage.removeItem('english-local-owner-v1'));
 await hold();await q.getByRole('button',{name:'读一遍，继续',exact:true}).click();await q.getByText('正在保存这一步…',{exact:true}).waitFor();
 await q.getByText('本次词汇记录尚未保存，请重试；仍停留在当前词。',{exact:true}).waitFor();await q.getByRole('heading',{name:'like',exact:true}).waitFor();assert.equal((await read()).like.at,seed.like.at);await release();
 await q.evaluate(()=>Object.defineProperty(navigator,'locks',{value:undefined,configurable:true}));await q.getByRole('button',{name:'读一遍，继续',exact:true}).click();await q.getByRole('heading',{name:'basketball',exact:true}).waitFor();assert.ok((await read()).i);
 // Reusing a review ID for contradictory facts is rejected by the server without changing its revision.
 const valid=parallel,current=await(await p.request.get(`${base}/api/learning-backup`)).json();
 const stored=await p.request.put(`${base}/api/learning-backup`,{headers:{Origin:new URL(base).origin},data:{revision:current.revision,expectedScope:current.scope,data:{'english-vocabulary-v1':JSON.stringify(valid)}}});assert.ok(stored.ok(),await stored.text());
 const server=await(await p.request.get(`${base}/api/learning-backup`)).json();assert.deepEqual(JSON.parse(server.data['english-vocabulary-v1']),valid);
 const conflicting=structuredClone(valid);conflicting.i.reviews.push({...conflicting.i.reviews[0],correct:!conflicting.i.reviews[0].correct});
 const rejected=await p.request.put(`${base}/api/learning-backup`,{headers:{Origin:new URL(base).origin},data:{revision:server.revision,expectedScope:server.scope,data:{'english-vocabulary-v1':JSON.stringify(conflicting)}}});assert.equal(rejected.status(),400);
 const retained=await(await p.request.get(`${base}/api/learning-backup`)).json();assert.equal(retained.revision,server.revision);assert.deepEqual(retained.data,server.data);
 for(const page of [p,q])assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);assert.deepEqual(errors,[]);
 console.log('场景词汇保存通过：双页复习合并、先保存后反馈、配额失败不推进、稳定ID重试、退出取消、损坏原文保留、第二页修复、预习成功才前进、身份切换拒绝、等待超时与无锁回退、服务器冲突拒绝与320px。');
}finally{await browser.close();}
