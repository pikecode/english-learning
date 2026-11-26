import assert from 'node:assert/strict';
import {chromium,webkit,devices} from 'playwright';
const useWebKit=process.env.DAILY_ENGINE==='webkit';
const browser=await(useWebKit?webkit.launch({headless:true}):chromium.launch({channel:process.env.PLAYWRIGHT_CHANNEL||'chrome'}));
try {
 const context=await browser.newContext({...useWebKit?devices['iPhone 13']:{},viewport:{width:320,height:740}}),page=await context.newPage(),errors=[];
 page.on('pageerror',error=>errors.push(error.message));const base=process.env.TEST_BASE_URL||'http://localhost:3100';await page.goto(base);
 const select=page.getByLabel('今天可用时间',{exact:true}),panel=page.getByRole('region',{name:'每日安排',exact:true}),key='english-daily-budget-v1:guest';
 await select.selectOption('45');await page.reload();await page.waitForFunction(()=>document.querySelector('#daily-budget')?.value==='45');
 await page.evaluate(key=>{window.originalDailySet=Storage.prototype.setItem;Storage.prototype.setItem=function(name,value){if(name===key)throw new DOMException('quota','QuotaExceededError');return window.originalDailySet.call(this,name,value);};},key);
 await select.selectOption('30');await panel.getByText('时长设置本次有效，浏览器尚未保存；刷新后会恢复原设置。',{exact:true}).waitFor();assert.equal(await select.inputValue(),'30');assert.equal(await page.evaluate(key=>JSON.parse(localStorage.getItem(key)).budget,key),45);
 await page.evaluate(()=>{Storage.prototype.setItem=window.originalDailySet;});await page.reload();await page.waitForFunction(()=>document.querySelector('#daily-budget')?.value==='45');
 await page.evaluate(key=>localStorage.setItem(key,'broken-preference'),key);await page.reload();await panel.getByText('时长设置暂时无法读取，先按20分钟安排；原设置未修改，可重新选择时长。',{exact:true}).waitFor();assert.equal(await select.inputValue(),'20');assert.equal(await page.evaluate(key=>localStorage.getItem(key),key),'broken-preference');await select.selectOption('30');
 const second=await context.newPage();await second.goto(base);await second.getByLabel('今天可用时间',{exact:true}).selectOption('45');await page.waitForFunction(()=>document.querySelector('#daily-budget')?.value==='45');
 await page.evaluate(()=>{localStorage.setItem('english-learning-route-v1:daily-test-owner',JSON.stringify({version:1,focus:'balanced',lessonId:null}));localStorage.setItem('english-local-owner-v1','daily-test-owner');window.dispatchEvent(new Event('english-learning-change'));});await page.waitForFunction(()=>document.querySelector('#daily-budget')?.value==='20');await select.selectOption('30');
 await page.evaluate(()=>{localStorage.removeItem('english-local-owner-v1');window.dispatchEvent(new Event('english-learning-change'));});await page.waitForFunction(()=>document.querySelector('#daily-budget')?.value==='45');
 assert.equal(await page.evaluate(()=>JSON.parse(localStorage.getItem('english-daily-budget-v1:daily-test-owner')).budget),30);
 const learningKeys=['english-skills-v1','english-learning-v1','english-passages-v1','english-wordbank-v1'];assert.ok((await page.evaluate(keys=>keys.map(key=>localStorage.getItem(key)),learningKeys)).every(value=>value===null));assert.deepEqual(errors,[]);
 console.log(`${useWebKit?'WebKit':'Chrome'} daily budget preference passed: refresh, failed-save session fallback, invalid raw preservation and explicit repair, real cross-page storage updates, simulated local identity separation, and no learning facts written. Identity simulation is not an authenticated login test.`);
}finally{await browser.close();}
