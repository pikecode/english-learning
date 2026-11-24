import assert from 'node:assert/strict';
import fs from 'node:fs';
import {randomBytes} from 'node:crypto';
import {chromium} from 'playwright';
import {waitForAuthenticatedSession} from './lib/auth-session-ready.mjs';
const base=process.env.TEST_BASE_URL||'http://localhost:3100';
if(!['localhost','127.0.0.1','[::1]'].includes(new URL(base).hostname))throw Error('Only local test accounts');
const browser=await chromium.launch({channel:process.env.PLAYWRIGHT_CHANNEL||'chrome'});
try{
 const a=await browser.newContext({viewport:{width:320,height:740}}),b=await browser.newContext({viewport:{width:390,height:844}}),other=await browser.newContext();
 const username=`sentence_${Date.now()}`,password=randomBytes(18).toString('hex');
 const signup=await a.request.post(`${base}/api/auth/sign-up/email`,{data:{username,name:username,password,email:`${username}@learn.invalid`}});assert.ok(signup.ok());const account=(await signup.json()).user.id;
 const signin=await b.request.post(`${base}/api/auth/sign-in/username`,{data:{username,password}});assert.ok(signin.ok());
 await waitForAuthenticatedSession(a.request,base,account);await waitForAuthenticatedSession(b.request,base,account);
 const p=await a.newPage(),q=await b.newPage(),errors=[];for(const page of[p,q])page.on('pageerror',e=>errors.push(e.message));
 for(const page of[p,q]){await page.goto(base);await page.evaluate(id=>localStorage.setItem('english-local-owner-v1',id),account);await page.reload();await page.getByRole('status').filter({hasText:'学习进度已自动同步'}).waitFor();}
 const tasks=JSON.parse(fs.readFileSync('src/modules/learning/sentence-expression-content.json','utf8')).tasks;
 const form=page=>page.getByRole('region',{name:'整句改写练习'});
 async function enter(page,index){await page.getByRole('button',{name:'能力训练',exact:true}).click();await page.getByRole('button',{name:'开始整句改写',exact:true}).click();await form(page).getByLabel('选择练习',{exact:true}).selectOption(String(index));}
 async function answer(page,index){await form(page).getByLabel('改写后的完整句子',{exact:true}).fill(tasks[index].modelAnswer);await form(page).getByRole('button',{name:'检查并保存句子',exact:true}).click();await form(page).getByRole('heading',{name:'与参考句吻合',exact:true}).waitFor();}
 const back=page=>form(page).getByRole('button',{name:'返回能力训练',exact:true}).click();
 const saved=page=>page.getByRole('status').filter({hasText:'学习进度已自动同步'}).waitFor();
 const read=page=>page.evaluate(()=>JSON.parse(localStorage.getItem('english-sentences-v1')||'{"attempts":[]}'));
 async function pollServer(count){for(let i=0;i<60;i++){const response=await a.request.get(`${base}/api/learning-backup`),snapshot=await response.json(),state=JSON.parse(snapshot.data?.['english-sentences-v1']||'{"attempts":[]}');if(state.attempts.length===count)return state;await new Promise(r=>setTimeout(r,500));}throw Error(`Server did not reach ${count} attempts`);}
 await enter(p,0);await answer(p,0);await back(p);await pollServer(1);await saved(p);
 await q.evaluate(()=>window.dispatchEvent(new Event('online')));await q.waitForFunction(()=>JSON.parse(localStorage.getItem('english-sentences-v1')||'{"attempts":[]}').attempts.length===1);
 // Both devices learn independently offline; reconnect merges actual immutable facts.
 await enter(p,1);await enter(q,2);await a.setOffline(true);await b.setOffline(true);
 await answer(p,1);await form(q).getByRole('button',{name:'需要一点句型提示',exact:true}).click();await form(q).getByRole('button',{name:'收起句型提示',exact:true}).waitFor();await answer(q,2);await back(p);await back(q);
 assert.equal((await read(p)).attempts.length,2);assert.equal((await read(q)).attempts.length,2);
 await a.setOffline(false);await p.evaluate(()=>window.dispatchEvent(new Event('online')));await pollServer(2);await saved(p);
 await b.setOffline(false);await q.evaluate(()=>window.dispatchEvent(new Event('online')));const merged=await pollServer(3);await saved(q);
 await p.evaluate(()=>window.dispatchEvent(new Event('online')));await p.waitForFunction(()=>JSON.parse(localStorage.getItem('english-sentences-v1')||'{"attempts":[]}').attempts.length===3);
 for(const page of[p,q]){const state=await read(page);assert.deepEqual(new Set(state.attempts.map(a=>a.id)),new Set(merged.attempts.map(a=>a.id)));assert.equal(state.attempts.filter(a=>a.assisted).length,1);assert.equal(Object.keys(state.referenceViews).length,3);assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);}
 const foreign=await other.request.get(`${base}/api/learning-backup`),foreignBackup=await foreign.json();assert.equal(foreignBackup.accountId,null);assert.equal(foreignBackup.data,null);
 // Account switch preserves each canonical row independently.
 await p.getByRole('button',{name:'我的进步',exact:true}).click();await Promise.all([p.waitForEvent('load'),p.getByRole('button',{name:'退出账号，回到匿名学习',exact:true}).click()]);await p.getByRole('button',{name:'能力训练',exact:true}).click();await p.getByRole('region',{name:'整句改写目标'}).getByText('已练 0 / 8 题 · 未额外看提示参考吻合 0 题',{exact:true}).waitFor();assert.equal(await p.evaluate(()=>localStorage.getItem('english-sentences-v1')),null);
 await a.request.post(`${base}/api/auth/sign-in/username`,{data:{username,password}});await waitForAuthenticatedSession(a.request,base,account);await p.reload();await Promise.all([p.waitForEvent('load'),p.getByRole('button',{name:'载入这个账号的服务端备份',exact:true}).click()]);await p.getByRole('button',{name:'能力训练',exact:true}).click();await p.getByRole('region',{name:'整句改写目标'}).getByText('已练 3 / 8 题 · 未额外看提示参考吻合 2 题',{exact:true}).waitFor();assert.equal((await read(p)).attempts.length,3);
 assert.deepEqual(errors,[]);fs.writeFileSync('tmp/browser/sentence-sync-result.json',JSON.stringify({at:new Date().toISOString(),actualTwoDevices:true,offlineThreeWayMerge:true,referenceViewsPreserved:true,anonymousIsolation:true,logoutAndReturn:true,mobile320:true},null,2));console.log('整句同步通过：真实双会话、离线并行三方合并、帮助事实、匿名隔离及退出再登录恢复。');
}finally{await browser.close();}
