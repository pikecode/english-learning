import assert from 'node:assert/strict';
import fs from 'node:fs';
import {chromium,webkit,devices} from 'playwright';
const useWebKit=process.env.GRAMMAR_ENGINE==='webkit';
const browser=await(useWebKit?webkit.launch():chromium.launch({channel:process.env.PLAYWRIGHT_CHANNEL||'chrome'}));
const base=process.env.TEST_BASE_URL||'http://localhost:3100';
if(!['localhost','127.0.0.1','[::1]'].includes(new URL(base).hostname))throw Error('Question evidence UI check requires a local test server');
const lesson=JSON.parse(fs.readFileSync('src/modules/learning/grammar-lessons.json')).find(item=>item.id==='be-verbs');
const pageOptions={...useWebKit?devices['iPhone 13']:{},viewport:{width:320,height:740}};
const read=page=>page.evaluate(()=>JSON.parse(localStorage.getItem('english-learning-v1')));
const cursor=page=>page.evaluate(()=>JSON.parse(localStorage.getItem('english-grammar-session-v1')));
const history=page=>page.locator('section.history').filter({has:page.getByRole('heading',{name:'最近的专项练习',exact:true})});
async function open(page){await page.getByRole('button',{name:'我的进步',exact:true}).click();await page.getByLabel('查找知识点',{exact:true}).fill(lesson.title);await page.locator('.map article').filter({has:page.getByRole('heading',{name:lesson.title,exact:true})}).getByRole('button').click();}
async function answer(page,question,last=false){await page.getByLabel(question.choices[question.answer],{exact:true}).check();await page.getByRole('button',{name:'确认答案',exact:true}).click();await page.getByRole('button',{name:last?'查看学习结果':'继续下一题',exact:true}).click();}
try{
 const page=await browser.newPage(pageOptions),errors=[];page.on('pageerror',error=>errors.push(error.message));await page.goto(base);await open(page);
 await page.locator('.question-understanding summary').click();await page.locator('.question-understanding summary').click();
 await page.waitForFunction(()=>JSON.parse(localStorage.getItem('english-grammar-session-v1')||'null')?.currentHelp===true);
 const wrong=(lesson.practice[0].answer+1)%lesson.practice[0].choices.length;
 await page.getByLabel(lesson.practice[0].choices[wrong],{exact:true}).check();await page.getByRole('button',{name:'确认答案',exact:true}).click();await page.getByRole('button',{name:'继续下一题',exact:true}).click();
 await page.waitForFunction(()=>JSON.parse(localStorage.getItem('english-grammar-session-v1')||'null')?.index===1);
 assert.equal((await cursor(page)).answers[0][2],1);assert.equal((await cursor(page)).currentHelp,false);
 await page.reload();await page.getByRole('button',{name:'我的进步',exact:true}).click();await page.getByRole('button',{name:/继续上次专项/}).click();await answer(page,lesson.practice[1],true);
 await page.waitForFunction(()=>JSON.parse(localStorage.getItem('english-grammar-session-v1')||'null')?.finished===true);
 const state=await read(page),record=state.attempts.at(-1);assert.equal(record.correct,1);assert.equal(record.responses.length,2);assert.equal(record.responses[0][2],wrong);assert.deepEqual(record.responses.map(row=>row[3]),[1,0]);assert.ok(Number.isInteger(record.responses[0][4]));assert.equal(record.responses[1][4],null);assert.equal(state.progress['be-verbs'].level,0);
 const data=await page.evaluate(()=>Object.fromEntries(['english-learning-v1','english-grammar-session-v1'].map(key=>[key,localStorage.getItem(key)])));
 const initial=await(await page.request.get(`${base}/api/learning-backup`)).json();const saved=await page.request.put(`${base}/api/learning-backup`,{headers:{Origin:new URL(base).origin},data:{revision:initial.revision,expectedScope:initial.scope,data}});assert.ok(saved.ok(),await saved.text());
 const restored=await(await page.request.get(`${base}/api/learning-backup`)).json();assert.deepEqual(JSON.parse(restored.data['english-learning-v1']),state);
 const bad=JSON.parse(data['english-grammar-session-v1']);bad.answers[0][1]=lesson.practice[0].answer;
 const rejected=await page.request.put(`${base}/api/learning-backup`,{headers:{Origin:new URL(base).origin},data:{revision:restored.revision,expectedScope:restored.scope,data:{'english-grammar-session-v1':JSON.stringify(bad)}}});assert.equal(rejected.status(),400);assert.equal((await(await page.request.get(`${base}/api/learning-backup`)).json()).revision,restored.revision);
 await page.getByRole('button',{name:'回到学习地图',exact:true}).click();await page.getByRole('button',{name:'我的进步',exact:true}).click();
 const before=await page.evaluate(()=>localStorage.getItem('english-learning-v1'));await history(page).getByText('查看逐题记录 · 2/2 题',{exact:true}).click();
 await history(page).getByText(`你的选择：${lesson.practice[0].choices[wrong]}`,{exact:true}).waitFor();await history(page).getByText('本次未答对 · 使用过帮助',{exact:true}).waitFor();await history(page).getByText('本次独立答对 · 未使用帮助',{exact:true}).waitFor();
 assert.equal(await page.evaluate(()=>localStorage.getItem('english-learning-v1')),before);assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);assert.deepEqual(errors,[]);
 await history(page).screenshot({path:`tmp/browser/grammar-evidence-${useWebKit?'webkit':'chrome'}-320.png`});await page.close();
 const diagnostic=await browser.newPage(pageOptions);await diagnostic.goto(base);await diagnostic.getByRole('button',{name:'我的进步',exact:true}).click();await diagnostic.getByRole('button',{name:'基础诊断 · 6 题',exact:true}).click();
 await diagnostic.waitForFunction(()=>JSON.parse(localStorage.getItem('english-grammar-session-v1')||'null')?.session.mode==='diagnostic');const questions=(await cursor(diagnostic)).session.questions;
 for(let index=0;index<questions.length;index++){
  if(index===0)await diagnostic.getByRole('button',{name:'还没学过，先记录下来',exact:true}).click();
  else{if(index===1){await diagnostic.getByRole('button',{name:'这句看不懂，先认词',exact:true}).click();await diagnostic.locator('.question-understanding summary').click();}await diagnostic.getByLabel(questions[index].choices[questions[index].answer],{exact:true}).check();await diagnostic.getByRole('button',{name:'确认答案',exact:true}).click();}
  await diagnostic.getByRole('button',{name:index===questions.length-1?'查看学习结果':'继续下一题',exact:true}).click();
 }
 const diagnosis=await read(diagnostic);assert.equal(diagnosis.attempts.length,6);assert.deepEqual(diagnosis.progress,{});assert.equal(diagnosis.attempts[0].responses[0][2],null);assert.deepEqual(diagnosis.attempts.map(attempt=>attempt.hinted),[false,true,false,false,false,false]);await diagnostic.close();
 const old=await browser.newPage(pageOptions);await old.addInitScript(lesson=>localStorage.setItem('english-grammar-session-v1',JSON.stringify({version:1,session:{id:'old-partial',mode:'practice',lesson,questions:lesson.practice,sourceLessonIds:lesson.practice.map(()=>lesson.id)},index:1,choice:null,submitted:false,hinted:false,usedHint:false,score:1,finished:false})),lesson);
 await old.goto(base);await old.getByRole('button',{name:'我的进步',exact:true}).click();await old.getByRole('button',{name:/继续上次专项/}).click();await answer(old,lesson.practice[1],true);
 const oldState=await read(old);assert.equal(oldState.attempts[0].responses.length,1);assert.equal(oldState.attempts[0].responses[0][0],1);await old.getByRole('button',{name:'回到学习地图',exact:true}).click();await old.getByRole('button',{name:'我的进步',exact:true}).click();await history(old).getByText('查看逐题记录 · 1/2 题',{exact:true}).click();await history(old).getByText('这条早期记录只保留了部分题目明细，其余题目的选择和帮助情况未知。',{exact:true}).waitFor();await old.close();
 const unknown=await browser.newPage(pageOptions);await unknown.addInitScript(lesson=>localStorage.setItem('english-grammar-session-v1',JSON.stringify({version:1,session:{id:'old-unknown-help',mode:'practice',lesson,questions:lesson.practice,sourceLessonIds:lesson.practice.map(()=>lesson.id)},index:1,choice:null,submitted:false,hinted:false,usedHint:true,score:1,finished:false})),lesson);
 await unknown.goto(base);await unknown.getByRole('button',{name:'我的进步',exact:true}).click();await unknown.getByRole('button',{name:/继续上次专项/}).click();await answer(unknown,lesson.practice[1],true);const uncertain=await read(unknown);assert.equal(uncertain.attempts[0].responses,undefined);assert.equal(uncertain.attempts[0].hinted,true);await unknown.getByRole('button',{name:'回到学习地图',exact:true}).click();await unknown.getByRole('button',{name:'我的进步',exact:true}).click();await history(unknown).getByText('这条记录未保留逐题明细。',{exact:true}).waitFor();await unknown.close();
 const historical=JSON.parse(fs.readFileSync('scripts/browser/fixtures/grammar-history.json'));const past=await browser.newPage(pageOptions);await past.addInitScript(state=>localStorage.setItem('english-learning-v1',JSON.stringify(state)),historical);await past.goto(base);await past.getByRole('button',{name:'我的进步',exact:true}).click();await history(past).getByText('查看逐题记录 · 1/1 题',{exact:true}).click();await history(past).getByText(/保留当时题目版本/).waitFor();await history(past).getByText('主语 I 对应 am。（修订说明）',{exact:true}).waitFor();assert.deepEqual(await read(past),historical);await past.close();
 console.log(`${useWebKit?'WebKit':'Chrome'} question history passed: sticky per-question help, wrong/correct selections, fresh timing and unknown restored timing, refresh, diagnostic skip, old partial cursor, historical view, real backup and invalid cursor refusal, 320px. Fixtures are synthetic.`);
}finally{await browser.close();}
