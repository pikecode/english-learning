import assert from 'node:assert/strict';import fs from 'node:fs';import {chromium,webkit} from 'playwright';
const base=process.env.TEST_BASE_URL||'http://localhost:3100',results=[];
for(const engine of [chromium,webkit]){const browser=await engine.launch(engine===chromium?{channel:process.env.PLAYWRIGHT_CHANNEL||'chrome'}:{});try{
 const page=await browser.newPage({viewport:{width:320,height:740}}),owner='wakeup-fixture';let reads=0,writes=0,release,started;
 const blocked=new Promise(resolve=>release=resolve),firstRead=new Promise(resolve=>started=resolve);
 await page.addInitScript(owner=>localStorage.setItem('english-local-owner-v1',owner),owner);
 await page.route('**/api/auth/get-session',route=>route.fulfill({json:{user:{id:owner,name:'同步检查'},session:{}}}));
 await page.route('**/api/learning-backup',async route=>{if(route.request().method()!=='GET'){writes++;return route.fulfill({status:500});}reads++;if(reads===1){started();await blocked;}return route.fulfill({json:{accountId:owner,scope:'wakeup',revision:1,data:{}}});});
 await page.goto(base);await firstRead;await page.evaluate(()=>window.dispatchEvent(new Event('online')));
 // Let the previous one-second timer expire while the first response is held.
 await new Promise(resolve=>setTimeout(resolve,1200));assert.equal(reads,1);
 const followup=page.waitForRequest(request=>new URL(request.url()).pathname==='/api/learning-backup'&&request.method()==='GET',{timeout:5000});release();await followup;await page.getByRole('status').filter({hasText:'学习进度已自动同步'}).waitFor();assert.ok(reads>=2);assert.equal(writes,0);assert.equal(await page.evaluate(()=>localStorage.getItem('english-local-owner-v1')),owner);results.push({engine:engine.name(),heldReadThenOnline:true,queuedReadNotLost:true,noLearningWrites:true});
}finally{await browser.close();}}
fs.writeFileSync('tmp/browser/sync-wakeup-result.json',JSON.stringify({at:new Date().toISOString(),base,syntheticSession:true,results},null,2));console.log('同步唤醒通过：Chrome/WebKit慢查询期间的联网信号保留，结束后立即复核，无学习写入。');
