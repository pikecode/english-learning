import assert from 'node:assert/strict';
import fs from 'node:fs';
import {chromium,webkit,devices} from 'playwright';
const useWebKit=process.env.GRAMMAR_ENGINE==='webkit',browser=await(useWebKit?webkit.launch():chromium.launch({channel:process.env.PLAYWRIGHT_CHANNEL||'chrome'}));
const base=process.env.TEST_BASE_URL||'http://localhost:3100';
const lesson=JSON.parse(fs.readFileSync('src/modules/learning/grammar-lessons.json')).find(item=>item.id==='be-verbs');
const options={...useWebKit?devices['iPhone 13']:{},viewport:{width:320,height:740}};
const errors=[];
async function makePage(timeline=true){
 const context=await browser.newContext(options),page=await context.newPage();page.on('pageerror',error=>errors.push(error.message));
 await page.addInitScript(timeline=>{
  window.questionTimeNow=0;window.questionTimeHidden=false;window.questionTimeQueries=0;window.questionVisibility=[{name:'visible',startTime:0}];
  Object.defineProperty(performance,'now',{value:()=>window.questionTimeNow});
  const get=performance.getEntriesByType.bind(performance);performance.getEntriesByType=type=>{if(type==='visibility-state'){window.questionTimeQueries++;return timeline?window.questionVisibility:[];}return get(type);};
  Object.defineProperty(document,'hidden',{get:()=>window.questionTimeHidden});Object.defineProperty(document,'visibilityState',{get:()=>window.questionTimeHidden?'hidden':'visible'});
 },timeline);
 await page.goto(base);return page;
}
const setTime=(page,time,visible)=>page.evaluate(({time,visible})=>{window.questionTimeNow=time;if(visible!==undefined){window.questionTimeHidden=!visible;window.questionVisibility.push({name:visible?'visible':'hidden',startTime:time});document.dispatchEvent(new Event('visibilitychange'));}},{time,visible});
async function open(page){await page.getByRole('button',{name:'我的进步',exact:true}).click();await page.getByLabel('查找知识点',{exact:true}).fill(lesson.title);await page.locator('.map article').filter({has:page.getByRole('heading',{name:lesson.title,exact:true})}).getByRole('button').click();await page.waitForFunction(()=>JSON.parse(localStorage.getItem('english-grammar-session-v1')||'null')?.session.lesson.id==='be-verbs');}
const select=(page,index,wrong=false)=>page.getByLabel(lesson.practice[index].choices[(lesson.practice[index].answer+Number(wrong))%lesson.practice[index].choices.length],{exact:true}).check();
const confirm=page=>page.getByRole('button',{name:'确认答案',exact:true}).click();
const next=page=>page.getByRole('button',{name:'继续下一题',exact:true}).click();
const state=page=>page.evaluate(()=>JSON.parse(localStorage.getItem('english-learning-v1')));
try{
 for(const timeline of [true,false]){
  const page=await makePage(timeline);await open(page);const raw=await page.evaluate(()=>localStorage.getItem('english-grammar-session-v1'));
  await setTime(page,1200,false);await setTime(page,9200,true);await setTime(page,10000);await page.evaluate(()=>window.dispatchEvent(new Event('pagehide')));await setTime(page,15000);await page.evaluate(()=>window.dispatchEvent(new Event('pageshow')));await setTime(page,15500);
  assert.equal(await page.evaluate(()=>localStorage.getItem('english-grammar-session-v1')),raw,'Measurement events must not checkpoint storage');
  await select(page,0);await confirm(page);await page.waitForFunction(()=>JSON.parse(localStorage.getItem('english-grammar-session-v1')||'null')?.answers?.[0]?.[3]===2500);
  await setTime(page,20000);await next(page);await setTime(page,21400);await select(page,1);
  const host=await page.context().newPage();await host.goto(base);await host.evaluate(()=>{window.releaseTimeLock=null;void navigator.locks.request('english-grammar:guest',()=>new Promise(resolve=>{window.releaseTimeLock=resolve;}));});await host.waitForFunction(()=>typeof window.releaseTimeLock==='function');
  await confirm(page);await page.getByText('正在保存专项记录…',{exact:true}).waitFor();await setTime(page,25000,true);await host.evaluate(()=>window.releaseTimeLock());await page.getByRole('button',{name:'查看学习结果',exact:true}).waitFor();
  assert.deepEqual((await state(page)).attempts[0].responses.map(row=>row[4]),[2500,1400]);assert.ok(await page.evaluate(()=>window.questionTimeQueries>0));await host.close();await page.close();
 }
 for(const changed of [false,true]){
  const page=await makePage();await open(page);await setTime(page,1000);await select(page,0);await confirm(page);await next(page);await setTime(page,2500);await select(page,1);
  await page.evaluate(()=>{window.failTimeSave=true;window.timeWrites=[];const set=Storage.prototype.setItem;Storage.prototype.setItem=function(key,value){if(key==='english-learning-v1'){window.timeWrites.push(JSON.parse(value));if(window.failTimeSave)throw new DOMException('quota','QuotaExceededError');}return set.call(this,key,value);};});
  await confirm(page);await page.getByText(/本次专项记录尚未保存/).waitFor();await setTime(page,9000);if(changed)await select(page,1,true);await page.evaluate(()=>{window.failTimeSave=false;});await confirm(page);await page.getByRole('button',{name:'查看学习结果',exact:true}).waitFor();
  const writes=await page.evaluate(()=>window.timeWrites);assert.equal(writes.length,2);assert.equal(writes[0].attempts[0].responses[1][4],1500);
  if(changed)assert.equal(writes[1].attempts[0].responses[1][4],8000);else assert.deepEqual(writes[1].attempts[0],writes[0].attempts[0]);await page.close();
 }
 for(const submitted of [true,false]){
  const page=await makePage();await open(page);await setTime(page,800);if(submitted){await select(page,0);await confirm(page);await page.waitForFunction(()=>JSON.parse(localStorage.getItem('english-grammar-session-v1')||'null')?.submitted===true);}
  await page.reload();await page.getByRole('button',{name:'我的进步',exact:true}).click();await page.getByRole('button',{name:/继续上次专项/}).click();
  if(!submitted){await setTime(page,2000);await select(page,0);await confirm(page);}await next(page);await page.waitForFunction(()=>JSON.parse(localStorage.getItem('english-grammar-session-v1')||'null')?.index===1);await setTime(page,submitted?600:2600);await select(page,1);await confirm(page);await page.getByRole('button',{name:'查看学习结果',exact:true}).waitFor();
  assert.deepEqual((await state(page)).attempts[0].responses.map(row=>row[4]),[submitted?800:null,600]);assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);await page.close();
 }
 assert.deepEqual(errors,[]);
 console.log(`${useWebKit?'WebKit':'Chrome'} question timing passed: controlled visibility timeline and empty-entry fallback, hidden/pagehide/feedback/save waits excluded, no timer writes, same-fact retry frozen, changed choice resampled, confirmed refresh preserved, unanswered refresh unknown, next question fresh and 320px. Events/times are simulated, not physical-device measurements.`);
}finally{await browser.close();}
