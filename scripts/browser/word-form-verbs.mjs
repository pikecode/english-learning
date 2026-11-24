import assert from 'node:assert/strict';
import fs from 'node:fs';
import {chromium,webkit,devices} from 'playwright';
const engine=process.env.GRAMMAR_ENGINE==='webkit'?'webkit':'chrome';
const base=process.env.TEST_BASE_URL||'http://localhost:3100';
assert.ok(['localhost','127.0.0.1','[::1]'].includes(new URL(base).hostname));
const {tasks}=JSON.parse(fs.readFileSync('src/modules/learning/word-form-content.json'));
const verbs=tasks.filter(task=>task.category==='verb'),legacy=tasks.filter(task=>task.category!=='verb');
assert.equal(tasks.length,40);assert.equal(verbs.length,8);assert.equal(legacy.length,32);
const browser=await(engine==='webkit'?webkit.launch():chromium.launch({channel:process.env.PLAYWRIGHT_CHANNEL||'chrome'}));
try {
 const page=await browser.newPage({...engine==='webkit'?devices['iPhone 13']:{},viewport:{width:320,height:740}}),errors=[];
 page.on('pageerror',error=>errors.push(error.message));
 const at=new Date(Date.now()-1000).toISOString();
 const seed=legacy.map((task,index)=>({id:`legacy-wf-${index}`,kind:'word-form',taskId:task.id,at,correct:true,assisted:false,text:task.modelAnswer}));
 seed.push({id:'future-wf',kind:'word-form',taskId:'future-unknown-word-form',at,correct:true,assisted:false,text:'future'});
 await page.addInitScript(records=>{if(!localStorage.getItem('english-skills-v1'))localStorage.setItem('english-skills-v1',JSON.stringify(records));},seed);
 async function open(){await page.getByRole('button',{name:'能力训练',exact:true}).click();await page.locator('.cards article').filter({has:page.getByRole('heading',{name:'单词形式练习',exact:true})}).getByRole('button',{name:'开始训练',exact:true}).click();}
 await page.goto(base);await page.getByRole('button',{name:'能力训练',exact:true}).click();
 await page.getByText('已练 32 / 40 题 · 最近未看帮助答对 32 题',{exact:true}).waitFor();
 await page.getByText('看看哪类词形还需要练',{exact:true}).click();
 const goal=page.getByLabel('词形分类进度',{exact:true}).getByRole('listitem').filter({hasText:'动词形式'});
 await goal.getByText('未练 8 · 待巩固 0 · 最近未看帮助答对 0 / 8',{exact:true}).waitFor();
 await page.locator('.cards article').filter({has:page.getByRole('heading',{name:'单词形式练习',exact:true})}).getByRole('button',{name:'开始训练',exact:true}).click();
 for(const [index,task]of verbs.entries()){
  await page.getByText(task.template,{exact:true}).waitFor();
  const action=await page.getByRole('button',{name:'检查并保存',exact:true}).boundingBox();
  if(!action || action.y<0 || action.y+action.height>740){await page.screenshot({path:`tmp/browser/word-form-verbs-${engine}-layout-failure.png`,fullPage:true});}
  assert.ok(action && action.y>=0 && action.y+action.height<=740,`词形题首屏完整可见提交操作：${task.id} ${JSON.stringify(action)}`);
  if(task.id==='word-form-verb-make-context')await page.screenshot({path:`tmp/browser/word-form-verbs-${engine}-320.png`});
  if(index===0){await page.getByLabel('英语词形',{exact:true}).fill('play');await page.getByRole('button',{name:'检查并保存',exact:true}).click();await page.getByRole('heading',{name:'看懂变化，再试一次',exact:true}).waitFor();await page.getByRole('button',{name:'看懂了，再练这题',exact:true}).click();await page.getByText(task.template,{exact:true}).waitFor();}
  if(index===1){await page.getByText('看不懂，先看句意和词形提示',{exact:true}).click();await page.getByText(task.translation,{exact:true}).waitFor();await page.getByText('看不懂，先看句意和词形提示',{exact:true}).click();}
  await page.getByLabel('英语词形',{exact:true}).fill(task.modelAnswer);
  await page.getByRole('button',{name:'检查并保存',exact:true}).click();await page.getByRole('heading',{name:'这次用对了',exact:true}).waitFor();
  if(task.stage==='context-check')await page.getByText('换个句子，重新判断',{exact:true}).waitFor();
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
  if(index===3){await page.reload();await open();}
  else if(index<verbs.length-1)await page.getByRole('button',{name:'继续下一题',exact:true}).click();
 }
 await page.getByRole('button',{name:'回到能力训练',exact:true}).click();
 await page.getByText('已练 40 / 40 题 · 最近未看帮助答对 38 题',{exact:true}).waitFor();
 await page.getByText('看看哪类词形还需要练',{exact:true}).click();
 await page.getByLabel('词形分类进度',{exact:true}).getByRole('listitem').filter({hasText:'动词形式'}).getByText('未练 0 · 待巩固 2 · 最近未看帮助答对 6 / 8',{exact:true}).waitFor();
 await page.getByText('换句子检验：已练 20 / 20 题 · 最近未看帮助答对 20 题',{exact:true}).waitFor();
 const records=await page.evaluate(()=>JSON.parse(localStorage.getItem('english-skills-v1')));
 assert.equal(records.length,42);assert.deepEqual(records.slice(0,33),seed);assert.equal(new Set(records.map(row=>row.id)).size,42);
 assert.equal(records.filter(row=>verbs.some(task=>task.id===row.taskId)&&row.assisted).length,2);
 for(const key of['english-wordbank-v1','english-learning-v1'])assert.equal(await page.evaluate(key=>localStorage.getItem(key),key),null);
 const initial=await(await page.request.get(`${base}/api/learning-backup`)).json();
 const saved=await page.request.put(`${base}/api/learning-backup`,{headers:{Origin:new URL(base).origin},data:{revision:initial.revision,expectedScope:initial.scope,data:{'english-skills-v1':JSON.stringify(records)}}});assert.ok(saved.ok(),await saved.text());
 const restored=await(await page.request.get(`${base}/api/learning-backup`)).json();assert.deepEqual(JSON.parse(restored.data['english-skills-v1']),records);
 assert.deepEqual(errors,[]);
 console.log(`${engine}: eight verb-form inputs, old 32 records preserved, unknown target excluded, wrong retry, sticky help, independent new contexts, refresh, five categories, no vocabulary/grammar mastery writes, real backup and 320px passed. Seeded history is synthetic.`);
} finally {await browser.close();}
