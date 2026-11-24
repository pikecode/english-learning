import assert from 'node:assert/strict';
import {chromium} from 'playwright';
const base=process.env.TEST_BASE_URL||'http://localhost:3100';
const browser=await chromium.launch({channel:process.env.PLAYWRIGHT_CHANNEL||'chrome'});
try{
 const context=await browser.newContext({viewport:{width:320,height:740}});
 const p=await context.newPage(),q=await context.newPage(),host=await context.newPage();
 const errors=[];for(const page of [p,q,host])page.on('pageerror',e=>errors.push(e.message));
 await Promise.all([p,q,host].map(page=>page.goto(base)));
 const raw=()=>host.evaluate(()=>localStorage.getItem('english-grammar-session-v1'));
 const saved=async()=>JSON.parse(await raw());
 async function enter(page){await page.getByRole('button',{name:'我的进步',exact:true}).click();await page.getByRole('button',{name:'基础诊断 · 6 题',exact:true}).click();await page.getByRole('heading',{name:'名词单复数',exact:true}).waitFor();}
 async function hold(){await host.evaluate(()=>{window.releaseCursor=null;void navigator.locks.request('english-grammar-cursor:guest',()=>new Promise(resolve=>{window.releaseCursor=resolve;}));});await host.waitForFunction(()=>typeof window.releaseCursor==='function');}
 const release=()=>host.evaluate(()=>window.releaseCursor());
 const waitChoice=choice=>host.waitForFunction(choice=>JSON.parse(localStorage.getItem('english-grammar-session-v1')||'null')?.choice===choice,choice);
 await enter(p);await host.waitForFunction(()=>localStorage.getItem('english-grammar-session-v1')!==null);const firstId=(await saved()).session.id;
 await p.locator('.workspace input[type=radio]').first().check();await waitChoice(0);
 await enter(q);await host.waitForFunction(id=>JSON.parse(localStorage.getItem('english-grammar-session-v1')).session.id!==id,firstId);const foreign=await raw();
 await p.locator('.workspace input[type=radio]').nth(1).check();await p.getByRole('alert').filter({hasText:'另一页更新'}).waitFor();assert.equal(await raw(),foreign);
 await q.locator('.workspace input[type=radio]').first().check();await waitChoice(0);const currentId=(await saved()).session.id;
 await p.getByRole('button',{name:'返回学习地图',exact:true}).click();await p.getByRole('button',{name:'继续上次专项 · 基础诊断',exact:true}).click();await p.getByRole('heading',{name:'名词单复数',exact:true}).waitFor();assert.equal(await p.locator('.workspace input[type=radio]').first().isChecked(),true);assert.equal((await saved()).session.id,currentId);
 const beforeQuota=await raw();await p.evaluate(()=>{window.cursorQuotaWrites=[];window.cursorSet=Storage.prototype.setItem;Storage.prototype.setItem=function(key,value){if(key==='english-grammar-session-v1'){window.cursorQuotaWrites.push({before:localStorage.getItem(key),after:value});throw new DOMException('quota','QuotaExceededError');}return window.cursorSet.call(this,key,value);};});
 await p.locator('.workspace input[type=radio]').nth(1).check();await p.getByRole('alert').filter({hasText:'专项断点保存失败'}).waitFor();assert.equal(await raw(),beforeQuota);assert.equal(await p.locator('.workspace input[type=radio]').nth(1).isChecked(),true);const quotaWrites=await p.evaluate(()=>window.cursorQuotaWrites);assert.ok(quotaWrites.length);assert.ok(quotaWrites.every(write=>write.before!==write.after),'Unchanged cursors must not attempt storage writes');assert.equal(JSON.parse(quotaWrites.at(-1).after).choice,1);await p.evaluate(()=>{Storage.prototype.setItem=window.cursorSet;});
 await p.getByRole('button',{name:'重试保存断点',exact:true}).focus();await p.keyboard.press('Enter');await waitChoice(1);
 await p.locator('.workspace input[type=radio]').nth(2).check();await waitChoice(2);await p.getByRole('alert').filter({hasText:'专项断点保存失败'}).waitFor({state:'hidden'});
 // Only the latest selection may survive a real queued browser lock.
 await hold();await p.locator('.workspace input[type=radio]').first().check();await p.locator('.workspace input[type=radio]').nth(1).check();assert.equal((await saved()).choice,2);await release();await waitChoice(1);
 await hold();await p.locator('.workspace input[type=radio]').first().check();await p.getByRole('alert').filter({hasText:'专项断点等待超时'}).waitFor();assert.equal((await saved()).choice,1);await release();
 await p.getByRole('button',{name:'重试保存断点',exact:true}).click();await waitChoice(0);await p.locator('.workspace input[type=radio]').nth(1).check();await waitChoice(1);
 await hold();await p.locator('.workspace input[type=radio]').nth(2).check();await host.evaluate(()=>localStorage.setItem('english-local-owner-v1','changed-owner'));await release();await p.getByRole('alert').filter({hasText:'专项断点所属账号已变化'}).waitFor();assert.equal((await saved()).choice,1);await host.evaluate(()=>localStorage.removeItem('english-local-owner-v1'));await p.locator('.workspace input[type=radio]').first().check();await waitChoice(0);await p.locator('.workspace input[type=radio]').nth(1).check();await waitChoice(1);
 await hold();await p.locator('.workspace input[type=radio]').nth(2).check();await p.getByRole('button',{name:'返回学习地图',exact:true}).click();await release();assert.equal((await saved()).choice,1);
 const valid=await raw();await host.evaluate(()=>localStorage.setItem('english-grammar-session-v1','{broken'));await p.getByRole('alert').filter({hasText:'专项断点暂时无法读取'}).waitFor();await p.getByRole('button',{name:'基础诊断 · 6 题',exact:true}).click();assert.equal(await p.getByRole('button',{name:'返回学习地图',exact:true}).count(),0);assert.equal(await raw(),'{broken');
 await host.evaluate(valid=>localStorage.setItem('english-grammar-session-v1',valid),valid);await p.getByRole('alert').filter({hasText:'专项断点暂时无法读取'}).waitFor({state:'hidden'});
 // Finishing one page cannot delete a newer cursor, even when idle refresh observes it before cleanup runs.
 const complete=JSON.parse(valid);complete.session.id='completed-fixture';complete.index=complete.session.questions.length-1;complete.choice=complete.session.questions.at(-1).answer;complete.submitted=true;complete.finished=true;complete.score=complete.session.questions.length;
 await host.evaluate(value=>localStorage.setItem('english-grammar-session-v1',JSON.stringify(value)),complete);await p.getByRole('button',{name:'继续上次专项 · 基础诊断',exact:true}).click();await p.getByRole('heading',{name:'这次练习全部答对',exact:true}).waitFor();
 await hold();const newer={...complete,session:{...complete.session,id:'another-page-fixture'}};await host.evaluate(value=>localStorage.setItem('english-grammar-session-v1',JSON.stringify(value)),newer);await p.getByRole('button',{name:'返回学习地图',exact:true}).click();await release();await host.waitForFunction(()=>JSON.parse(localStorage.getItem('english-grammar-session-v1'))?.session.id==='another-page-fixture');
 assert.deepEqual(await saved(),newer);assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);assert.deepEqual(errors,[]);
 console.log('专项断点通过：另一页更新拒绝覆盖、恢复最新副本、配额失败保留选择、键盘/按钮重试、等待超时与身份防护、快速选择仅保存最新、退出取消、损坏原文保留及第二页修复、完成清理不删除其他页断点与320px。');
}finally{await browser.close();}
