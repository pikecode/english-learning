import assert from 'node:assert/strict';
import fs from 'node:fs';
import {chromium} from 'playwright';
const read=name=>JSON.parse(fs.readFileSync(new URL(`../../src/modules/learning/${name}`,import.meta.url),'utf8'));
const texts=read('cloze-content.json').texts,short=read('short-answer-content.json').tasks[0],notice=read('listening-notices.json').texts[0];
const base=process.env.TEST_BASE_URL || 'http://localhost:3100';
if(!['localhost','127.0.0.1','[::1]'].includes(new URL(base).hostname))throw Error('并发备份检查仅限本机');
const browser=await chromium.launch({channel:process.env.PLAYWRIGHT_CHANNEL || 'chrome'});
try{
 const context=await browser.newContext({viewport:{width:320,height:740}});
 const p=await context.newPage(),q=await context.newPage(),host=await context.newPage();
 const errors=[];for(const page of [p,q,host])page.on('pageerror',error=>errors.push(error.message));
 await Promise.all([p,q,host].map(page=>page.goto(base)));
 const records=()=>host.evaluate(()=>JSON.parse(localStorage.getItem('english-skills-v1')||'[]'));
 async function enter(page,name){await page.getByRole('button',{name:'能力训练',exact:true}).click();await page.locator('.cards article').filter({has:page.getByRole('heading',{name,exact:true})}).getByRole('button',{name:'开始训练',exact:true}).click();}
 async function back(page){await page.getByRole('button',{name:'回到能力训练',exact:true}).click();}
 async function hold(){await host.evaluate(()=>{window.releaseSkillsLock=null;void navigator.locks.request('english-skills:guest',()=>new Promise(resolve=>{window.releaseSkillsLock=resolve;}));});await host.waitForFunction(()=>typeof window.releaseSkillsLock==='function');}
 async function release(){await host.evaluate(()=>window.releaseSkillsLock());}
 async function fillCloze(page,text){await page.getByRole('heading',{name:text.title,exact:true}).waitFor();for(const blank of text.blanks){if(text.mode==='word-pool')await page.locator(`#${blank.id}`).selectOption(blank.modelAnswer);else await page.locator(`#${blank.id}`).fill(blank.modelAnswer);}}
 const pending=page=>page.getByText('正在保存本次训练…',{exact:true}).waitFor();
 async function count(size){await host.waitForFunction(size=>JSON.parse(localStorage.getItem('english-skills-v1')||'[]').length===size,size);}
 // Both pages queue full four-answer batches behind the same real browser lock.
 await enter(p,'语篇选词与首字母');await enter(q,'语篇选词与首字母');await fillCloze(p,texts[0]);await fillCloze(q,texts[0]);
 await hold();await Promise.all([p,q].map(page=>page.getByRole('button',{name:'提交本篇四个答案',exact:true}).click()));
 await Promise.all([pending(p),pending(q)]);assert.equal((await records()).length,0);
 for(const page of [p,q]){assert.equal(await page.locator('.cloze-training select').first().isDisabled(),true);assert.equal(await page.locator('.cloze-training details.learning-help').isVisible(),false);await page.locator('.cloze-training form').evaluate(form=>{form.requestSubmit();form.requestSubmit();});}
 await release();for(const page of [p,q])await page.getByRole('heading',{name:'本篇答对 4 / 4 空',exact:true}).waitFor();await count(8);
 assert.equal(new Set((await records()).map(record=>record.id)).size,8);
 // Writing and reading share the same key and must keep each other's additions.
 await back(p);await back(q);await enter(p,'英文消息写作');await enter(q,'图表与短文阅读');
 const draft='Hi Alex, I recommend the reading club. It meets after school in the library. Please bring your notebook and join us on Friday. I think you will enjoy the stories.';
 await p.getByLabel('我的英文消息',{exact:true}).fill(draft);await p.locator('.workspace input[type="checkbox"]').first().check();
 await q.locator('.workspace input[type="radio"]').first().check();await hold();
 await Promise.all([p.getByRole('button',{name:'保存这一版',exact:true}).click(),q.getByRole('button',{name:'检查阅读',exact:true}).click()]);
 await Promise.all([pending(p),pending(q)]);assert.equal((await records()).length,8);
 assert.equal(await p.getByLabel('我的英文消息',{exact:true}).isDisabled(),true);assert.equal(await q.locator('.workspace input[type="radio"]').first().isDisabled(),true);
 assert.equal(await p.locator('.workspace details.learning-help').isVisible(),false);assert.equal(await q.locator('.workspace details.learning-help').isVisible(),false);
 await release();await p.getByRole('heading',{name:'这一版留下来了',exact:true}).waitFor();await q.locator('.workspace .feedback').waitFor();await count(10);
 assert.equal((await records()).filter(record=>record.kind==='writing').length,1);assert.equal((await records()).filter(record=>record.kind==='reading').length,1);
 assert.equal(await p.getByRole('button',{name:'保存这一版',exact:true}).isDisabled(),true);
 await p.getByRole('button',{name:'保存这一版',exact:true}).evaluate(button=>button.click());assert.equal((await records()).length,10);
 // An edited version loses the old success message; quota retries reuse its ID.
 const edited=draft+' See you soon.';await p.getByLabel('我的英文消息',{exact:true}).fill(edited);
 assert.equal(await p.getByRole('heading',{name:'这一版留下来了',exact:true}).count(),0);
 await p.evaluate(()=>{window.originalConcurrencySet=Storage.prototype.setItem;window.writingAttempts=[];Storage.prototype.setItem=function(key,value){if(key==='english-skills-v1'){window.writingAttempts.push(JSON.parse(value).at(-1).id);throw new DOMException('quota','QuotaExceededError');}return window.originalConcurrencySet.call(this,key,value);};});
 await p.getByRole('button',{name:'保存这一版',exact:true}).click();await p.getByText('本次记录尚未保存，请重试；当前输入仍在本页。',{exact:true}).waitFor();assert.equal((await records()).length,10);assert.equal(await p.getByLabel('我的英文消息',{exact:true}).inputValue(),edited);
 await p.evaluate(()=>{Storage.prototype.setItem=function(key,value){if(key==='english-skills-v1')window.writingAttempts.push(JSON.parse(value).at(-1).id);return window.originalConcurrencySet.call(this,key,value);};});
 await p.getByRole('button',{name:'保存这一版',exact:true}).click();await p.getByRole('heading',{name:'这一版留下来了',exact:true}).waitFor();await count(11);
 const attempts=await p.evaluate(()=>window.writingAttempts);assert.equal(attempts.length,2);assert.equal(attempts[0],attempts[1]);await p.evaluate(()=>{Storage.prototype.setItem=window.originalConcurrencySet;});
 // Multiple saved versions must not skip the second unseen writing task.
 await back(p);await enter(p,'英文消息写作');
 await p.getByRole('heading',{name:'分享健康生活建议',exact:true}).waitFor();
 assert.equal(await p.getByLabel('我的英文消息',{exact:true}).inputValue(),'');
 // Short answers also wait, freeze help and reject repeated submit events.
 await back(q);await enter(q,'短文阅读简答');await q.locator('#short-answer-input').fill(short.questions[0].modelAnswer);await hold();
 await q.getByRole('button',{name:'提交并核对事实',exact:true}).click();await pending(q);assert.equal(await q.locator('#short-answer-input').isDisabled(),true);assert.equal(await q.locator('.short-answer-training .learning-help').isVisible(),false);
 await q.locator('.short-answer-training form').evaluate(form=>{form.requestSubmit();form.requestSubmit();});await release();await q.getByRole('heading',{name:'与参考事实一致',exact:true}).waitFor();await count(12);
 // Leaving aborts a queued write immediately, even if the student re-enters.
 await back(p);await enter(p,'语篇选词与首字母');await fillCloze(p,texts[1]);await hold();await p.getByRole('button',{name:'提交本篇四个答案',exact:true}).click();await pending(p);
 await back(p);await p.getByText('正在保存本次训练…',{exact:true}).waitFor({state:'hidden'});await enter(p,'语篇选词与首字母');await p.getByRole('heading',{name:texts[1].title,exact:true}).waitFor();await release();assert.equal((await records()).length,12);
 // An account change while queued prevents the old batch from being written.
 await fillCloze(p,texts[1]);await hold();await p.getByRole('button',{name:'提交本篇四个答案',exact:true}).click();await pending(p);
 await host.evaluate(()=>localStorage.setItem('english-local-owner-v1','changed-owner'));await release();await p.getByText('本次记录尚未保存，请重试；当前输入仍在本页。',{exact:true}).waitFor();assert.equal((await records()).length,12);
 await host.evaluate(()=>localStorage.removeItem('english-local-owner-v1'));
 // An unavailable lock times out without persisting or clearing answers.
 await hold();await p.getByRole('button',{name:'提交本篇四个答案',exact:true}).click();await pending(p);
 await p.getByText('本次记录尚未保存，请重试；当前输入仍在本页。',{exact:true}).waitFor();assert.equal((await records()).length,12);
 for(const blank of texts[1].blanks)assert.equal(await p.locator(`#${blank.id}`).inputValue(),blank.modelAnswer);
 await release();
 // In a browser without locks, the synchronous fallback still saves a whole batch.
 await p.evaluate(()=>Object.defineProperty(navigator,'locks',{value:undefined,configurable:true}));await p.getByRole('button',{name:'提交本篇四个答案',exact:true}).click();await p.getByRole('heading',{name:'本篇答对 4 / 4 空',exact:true}).waitFor();await count(16);
 // Text-assisted notice submission remains one atomic three-answer batch.
 await back(q);await host.evaluate(()=>{const records=JSON.parse(localStorage.getItem('english-skills-v1'));for(const [index,taskId] of ['after-school','borrow-book','save-resources','carry-books'].entries())records.push({id:`seed-notice-${index}`,kind:'listening',taskId,at:new Date().toISOString(),correct:true,assisted:false});localStorage.setItem('english-skills-v1',JSON.stringify(records));});
 await enter(q,'听记关键信息');await q.getByRole('heading',{name:notice.title,exact:true}).waitFor();await q.evaluate(()=>{HTMLMediaElement.prototype.play=function(){return Promise.reject(new DOMException('denied','NotAllowedError'));};});
 await q.getByText('需要帮助，查看文字稿',{exact:true}).click();await q.getByText(notice.translation,{exact:true}).waitFor();await q.getByText('需要帮助，查看文字稿',{exact:true}).click();
 for(const question of notice.questions)await q.getByLabel(question.template,{exact:true}).fill(question.modelAnswer);
 await q.getByRole('button',{name:'播放通知',exact:true}).click();await q.getByText('音频播放未完成，请重试或查看文字稿学习。',{exact:true}).waitFor();await hold();await q.getByRole('button',{name:'提交三条听记',exact:true}).click();await pending(q);assert.equal(await q.locator('.notice-listening input').first().isDisabled(),true);assert.equal(await q.locator('.notice-listening .learning-help').isVisible(),false);
 await q.locator('.notice-listening form').evaluate(form=>{form.requestSubmit();form.requestSubmit();});await release();await q.getByRole('heading',{name:'已记录 3 / 3 条正确信息',exact:true}).waitFor();await count(23);
 const all=await records();assert.equal(new Set(all.map(record=>record.id)).size,23);assert.ok(all.slice(-3).every(record=>record.assisted&&record.correct));
 const current=await(await q.request.get(`${base}/api/learning-backup`)).json();const stored=await q.request.put(`${base}/api/learning-backup`,{headers:{Origin:new URL(base).origin},data:{revision:current.revision,expectedScope:current.scope,data:{'english-skills-v1':JSON.stringify(all)}}});assert.ok(stored.ok(),await stored.text());
 const restored=await(await q.request.get(`${base}/api/learning-backup`)).json();assert.deepEqual(JSON.parse(restored.data['english-skills-v1']),all);
 for(const page of [p,q])assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);assert.deepEqual(errors,[]);
 console.log('能力并发通过：双页四空批量合并、混合读写保留、提交冻结与防重复、写作版本不跳题及稳定ID重试、简答/通知异步反馈、退出/身份变更取消、等待超时保留输入、无锁回退、23条备份和320px。');
}finally{await browser.close();}
