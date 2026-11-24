import assert from 'node:assert/strict';
import fs from 'node:fs';
import {chromium} from 'playwright';
const {tasks}=JSON.parse(fs.readFileSync('src/modules/learning/word-form-content.json','utf8'));
const base=process.env.TEST_BASE_URL||'http://localhost:3100';
const browser=await chromium.launch({channel:process.env.PLAYWRIGHT_CHANNEL||'chrome'});
try{
 const context=await browser.newContext({viewport:{width:320,height:740}});
 const p=await context.newPage(),q=await context.newPage(),host=await context.newPage();
 const errors=[];for(const page of [p,q,host])page.on('pageerror',e=>errors.push(e.message));
 await Promise.all([p,q,host].map(page=>page.goto(base)));
 async function enter(page){await page.getByRole('button',{name:'能力训练',exact:true}).click();await page.locator('.cards article').filter({has:page.getByRole('heading',{name:'单词形式练习',exact:true})}).getByRole('button',{name:'开始训练',exact:true}).click();}
 async function hold(){await host.evaluate(()=>{window.releaseWordForm=null;void navigator.locks.request('english-skills:guest',()=>new Promise(resolve=>{window.releaseWordForm=resolve;}));});await host.waitForFunction(()=>typeof window.releaseWordForm==='function');}
 const release=()=>host.evaluate(()=>window.releaseWordForm());
 const records=()=>host.evaluate(()=>JSON.parse(localStorage.getItem('english-skills-v1')||'[]'));
 for(const page of [p,q]){await enter(page);await page.getByLabel('英语词形',{exact:true}).fill(tasks[0].modelAnswer);}
 await hold();await Promise.all([p,q].map(page=>page.getByRole('button',{name:'检查并保存',exact:true}).click()));
 for(const page of [p,q]){
  await page.getByText('正在保存本次训练…',{exact:true}).waitFor();
  assert.equal(await page.getByLabel('英语词形',{exact:true}).isDisabled(),true);
  assert.equal(await page.locator('.workspace details.learning-help').isVisible(),false);
  await page.locator('.workspace form').evaluate(form=>{form.requestSubmit();form.requestSubmit();});
 }
 assert.equal((await records()).length,0);await release();
 for(const page of [p,q])await page.getByRole('heading',{name:'这次用对了',exact:true}).waitFor();
 assert.equal((await records()).length,2);assert.equal(new Set((await records()).map(r=>r.id)).size,2);
 await p.getByRole('button',{name:'继续下一题',exact:true}).click();await p.getByText(tasks[1].template,{exact:true}).waitFor();
 await p.getByLabel('英语词形',{exact:true}).fill(tasks[1].modelAnswer);
 await p.evaluate(()=>{window.wordFormSet=Storage.prototype.setItem;window.wordFormAttempts=[];Storage.prototype.setItem=function(key,value){if(key==='english-skills-v1'){window.wordFormAttempts.push(JSON.parse(value).at(-1).id);throw new DOMException('quota','QuotaExceededError');}return window.wordFormSet.call(this,key,value);};});
 await p.getByRole('button',{name:'检查并保存',exact:true}).click();await p.getByText('本次记录尚未保存，请重试；当前输入仍在本页。',{exact:true}).waitFor();
 assert.equal((await records()).length,2);assert.equal(await p.getByLabel('英语词形',{exact:true}).inputValue(),tasks[1].modelAnswer);assert.equal(await p.getByRole('heading',{name:'这次用对了',exact:true}).count(),0);
 await p.evaluate(()=>{Storage.prototype.setItem=function(key,value){if(key==='english-skills-v1')window.wordFormAttempts.push(JSON.parse(value).at(-1).id);return window.wordFormSet.call(this,key,value);};});
 await p.getByRole('button',{name:'检查并保存',exact:true}).click();await p.getByRole('heading',{name:'这次用对了',exact:true}).waitFor();
 assert.equal((await records()).length,3);const attempts=await p.evaluate(()=>window.wordFormAttempts);assert.equal(attempts.length,2);assert.equal(attempts[0],attempts[1]);await p.evaluate(()=>{Storage.prototype.setItem=window.wordFormSet;});
 await p.getByRole('button',{name:'继续下一题',exact:true}).click();await p.getByLabel('英语词形',{exact:true}).fill(tasks[2].modelAnswer);
 await hold();await p.getByRole('button',{name:'检查并保存',exact:true}).click();await p.getByText('正在保存本次训练…',{exact:true}).waitFor();
 await p.getByRole('button',{name:'回到能力训练',exact:true}).click();await p.getByText('正在保存本次训练…',{exact:true}).waitFor({state:'hidden'});await release();
 await p.getByText('看看哪类词形还需要练',{exact:true}).click();
 const goals=p.getByLabel('词形分类进度',{exact:true});await goals.getByText('未练 6 · 待巩固 0 · 最近未看帮助答对 2 / 8',{exact:true}).waitFor();
 await goals.getByText('换句子检验：已练 0 / 20 题 · 最近未看帮助答对 0 题',{exact:true}).waitFor();
 assert.equal((await records()).length,3);assert.equal(await goals.getByText('未练 8 · 待巩固 0 · 最近未看帮助答对 0 / 8',{exact:true}).count(),4);
 assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);assert.deepEqual(errors,[]);
 console.log('词形保存通过：双页串行保留、重复提交防护、输入与提示冻结、失败无成功反馈、同ID配额重试、退出取消、分类去重及320px。');
}finally{await browser.close();}
