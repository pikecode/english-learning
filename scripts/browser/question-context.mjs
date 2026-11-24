import assert from 'node:assert/strict';
import {chromium,webkit,devices} from 'playwright';
const useWebKit=process.env.GRAMMAR_ENGINE==='webkit';const browser=await(useWebKit?webkit.launch({headless:true}):chromium.launch({channel:process.env.PLAYWRIGHT_CHANNEL||'chrome'}));
try {
 const page=await browser.newPage({...useWebKit?devices['iPhone 13']:{},viewport:{width:320,height:740}}),errors=[];page.on('pageerror',error=>errors.push(error.message));const base=process.env.TEST_BASE_URL||'http://localhost:3100';await page.goto(base);await page.getByRole('button',{name:'我的进步',exact:true}).click();await page.getByLabel('查找知识点',{exact:true}).fill('日期表达与活动时间');await page.locator('.map article').filter({has:page.getByRole('heading',{name:'日期表达与活动时间',exact:true})}).getByRole('button').click();
 await page.getByLabel('21st April',{exact:true}).check();await page.getByRole('button',{name:'确认答案',exact:true}).click();await page.getByRole('button',{name:'继续下一题',exact:true}).click();await page.locator('.question-understanding summary').click();
 const may=page.locator('.question-word-list > div').filter({has:page.locator('dt').getByText('May',{exact:true})});await may.getByText('五月',{exact:true}).waitFor();assert.equal(await may.locator('dd').innerText(),'五月');assert.equal(await page.evaluate(()=>localStorage.getItem('english-vocabulary-v1')),null);
 await page.waitForFunction(()=>JSON.parse(localStorage.getItem('english-grammar-session-v1')||'null')?.session.questions[1].wordMeanings?.may==='五月');await page.reload();await page.getByRole('button',{name:'我的进步',exact:true}).click();await page.getByRole('button',{name:/继续上次专项/}).click();await page.locator('.question-understanding summary').click();await may.getByText('五月',{exact:true}).waitFor();
 await page.getByLabel('on',{exact:true}).check();await page.getByRole('button',{name:'确认答案',exact:true}).click();await page.getByRole('button',{name:'查看学习结果',exact:true}).click();await page.waitForFunction(()=>JSON.parse(localStorage.getItem('english-grammar-session-v1')||'null')?.finished===true);
 const data=await page.evaluate(()=>({grammar:JSON.parse(localStorage.getItem('english-learning-v1')),cursor:JSON.parse(localStorage.getItem('english-grammar-session-v1'))}));assert.equal(data.grammar.attempts.at(-1).hinted,true);assert.equal(data.grammar.progress['date-expressions'].level,0);
 const current=await(await page.request.get(`${base}/api/learning-backup`)).json();const saved=await page.request.put(`${base}/api/learning-backup`,{headers:{Origin:new URL(base).origin},data:{revision:current.revision,expectedScope:current.scope,data:{'english-grammar-session-v1':JSON.stringify(data.cursor)}}});assert.ok(saved.ok(),await saved.text());const server=await(await page.request.get(`${base}/api/learning-backup`)).json();assert.equal(JSON.parse(server.data['english-grammar-session-v1']).session.questions[1].wordMeanings.may,'五月');
 const invalid=structuredClone(data.cursor);invalid.session.questions[1].wordMeanings.may=5;const rejected=await page.request.put(`${base}/api/learning-backup`,{headers:{Origin:new URL(base).origin},data:{revision:server.revision,expectedScope:server.scope,data:{'english-grammar-session-v1':JSON.stringify(invalid)}}});assert.equal(rejected.status(),400);assert.equal((await(await page.request.get(`${base}/api/learning-backup`)).json()).revision,server.revision);assert.deepEqual(errors,[]);assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
 const cases=[
  {title:'一般现在时',second:true,words:{Does:'助动词，帮助构成一般现在时疑问句，这里不单独译为“做”'}},
  {title:'先读懂句子在说什么',words:{does:'做；执行（这里指做这个动作）'}},
  {title:'副词比较：动作做得怎样',words:{do:'这里代替前面的run，表示跑步'}},
  {title:'理解关系从句',review:true,words:{did:'助动词，帮助构成一般过去时疑问句，这里不单独译为“做”',do:'做（这里问汤姆做了什么）'}}
 ];
 for(const test of cases){
  const contextPage=await browser.newPage({...useWebKit?devices['iPhone 13']:{},viewport:{width:320,height:740}});
  const contextErrors=[];contextPage.on('pageerror',error=>contextErrors.push(error.message));
  if(test.review)await contextPage.addInitScript(()=>localStorage.setItem('english-learning-v1',JSON.stringify({version:1,attempts:[],progress:{'relative-clauses':{level:1,due:new Date(Date.now()-86400000).toISOString()}}})));
  await contextPage.goto(base);await contextPage.getByRole('button',{name:'我的进步',exact:true}).click();await contextPage.getByLabel('查找知识点',{exact:true}).fill(test.title);
  await contextPage.locator('.map article').filter({has:contextPage.getByRole('heading',{name:test.title,exact:true})}).getByRole('button').click();
  if(test.second){await contextPage.getByLabel('walks',{exact:true}).check();await contextPage.getByRole('button',{name:'确认答案',exact:true}).click();await contextPage.getByRole('button',{name:'继续下一题',exact:true}).click();}
  const help=contextPage.locator('.question-understanding');
  if(test.review)await contextPage.getByRole('button',{name:'这句看不懂，先认词',exact:true}).click();
  else await help.locator('summary').click();
  for(const [word,meaning]of Object.entries(test.words))await contextPage.locator('.question-word-list > div').filter({has:contextPage.locator('dt').getByText(word,{exact:true})}).getByText(meaning,{exact:true}).waitFor();
  assert.equal(await contextPage.evaluate(()=>localStorage.getItem('english-vocabulary-v1')),null);assert.equal(await contextPage.evaluate(()=>localStorage.getItem('english-wordbank-v1')),null);
  await contextPage.waitForFunction(()=>JSON.parse(localStorage.getItem('english-grammar-session-v1')||'null')?.usedHint===true);
  assert.equal(await contextPage.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);assert.deepEqual(contextErrors,[]);await contextPage.close();
 }
 console.log(`${useWebKit?'WebKit':'Chrome'} contextual question meanings passed: month meaning, auxiliary/lexical/substitute do roles, two roles in one prompt, assisted cursor and no vocabulary mastery write, refresh, real backup round trip, invalid mapping rejection and 320px.`);
}finally{await browser.close();}
