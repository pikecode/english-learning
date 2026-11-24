import assert from 'node:assert/strict';
import fs from 'node:fs';
import {chromium} from 'playwright';
const {tasks}=JSON.parse(fs.readFileSync('src/modules/learning/word-form-content.json','utf8'));
const bank=JSON.parse(fs.readFileSync('src/modules/learning/word-bank-content.json','utf8')).entries;
assert.equal(tasks.length,40);assert.equal(new Set(tasks.map(t=>t.id)).size,tasks.length);
for(const category of ['number','pronoun','building','comparison','verb'])assert.equal(tasks.filter(t=>t.category===category).length,8);
for(const task of tasks){assert.equal(task.template.split('____').length,2);assert.equal(bank.find(e=>e.id===task.sourceEntryId)?.term,task.baseWord);assert.ok(task.answers.includes(task.modelAnswer));assert.ok(task.translation&&task.explanation);}
const browser=await chromium.launch({channel:process.env.PLAYWRIGHT_CHANNEL||'chrome'});
try{
const page=await browser.newPage({viewport:{width:320,height:740}});
await page.goto(process.env.TEST_BASE_URL||'http://localhost:3100');
await page.getByRole('button',{name:'能力训练',exact:true}).click();
await page.locator('.cards article').filter({has:page.getByRole('heading',{name:'单词形式练习',exact:true})}).getByRole('button',{name:'开始训练',exact:true}).click();
for(const [index,task] of tasks.entries()){
 await page.getByText(task.template,{exact:true}).waitFor();
 if(index===0){
  await page.getByLabel('英语词形',{exact:true}).fill('box');await page.getByRole('button',{name:'检查并保存',exact:true}).click();await page.getByRole('heading',{name:'看懂变化，再试一次',exact:true}).waitFor();
  await page.getByRole('button',{name:'看懂了，再练这题',exact:true}).click();
 }
 if(index===1){await page.getByText('看不懂，先看句意和词形提示',{exact:true}).click();await page.getByText(task.translation,{exact:true}).waitFor();await page.getByText('看不懂，先看句意和词形提示',{exact:true}).click();}
 await page.getByLabel('英语词形',{exact:true}).fill(task.modelAnswer);
 await page.getByRole('button',{name:'检查并保存',exact:true}).click();await page.getByRole('heading',{name:'这次用对了',exact:true}).waitFor();
 assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
 if(task.stage==='context-check')await page.getByText('换个句子，重新判断',{exact:true}).waitFor();
 if(index<tasks.length-1)await page.getByRole('button',{name:'继续下一题',exact:true}).click();
}
await page.getByRole('button',{name:'回到能力训练',exact:true}).click();
await page.getByText(`已练 ${tasks.length} / ${tasks.length} 题 · 最近未看帮助答对 ${tasks.length-2} 题`,{exact:true}).waitFor();
await page.getByText('看看哪类词形还需要练',{exact:true}).click();
const categoryGoals=page.getByLabel('词形分类进度',{exact:true});
await categoryGoals.getByText('未练 0 · 待巩固 2 · 最近未看帮助答对 6 / 8',{exact:true}).waitFor();
assert.equal(await categoryGoals.getByText('未练 0 · 待巩固 0 · 最近未看帮助答对 8 / 8',{exact:true}).count(),4);
assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
await page.getByText('换句子检验：已练 20 / 20 题 · 最近未看帮助答对 20 题',{exact:true}).waitFor();
const records=await page.evaluate(()=>JSON.parse(localStorage.getItem('english-skills-v1')));
assert.equal(records.length,tasks.length+1);assert.equal(new Set(records.map(r=>r.id)).size,tasks.length+1);assert.equal(records.filter(r=>r.assisted).length,2);
assert.equal(await page.evaluate(()=>localStorage.getItem('english-wordbank-v1')),null);
await page.reload();await page.getByRole('button',{name:'能力训练',exact:true}).click();await page.getByText(`已练 ${tasks.length} / ${tasks.length} 题 · 最近未看帮助答对 ${tasks.length-2} 题`,{exact:true}).waitFor();
const base=process.env.TEST_BASE_URL||'http://localhost:3100';
const current=await(await page.request.get(`${base}/api/learning-backup`)).json();
const saved=await page.request.put(`${base}/api/learning-backup`,{headers:{Origin:new URL(base).origin},data:{revision:current.revision,expectedScope:current.scope,data:{'english-skills-v1':JSON.stringify(records)}}});
assert.ok(saved.ok(),await saved.text());
const server=await(await page.request.get(`${base}/api/learning-backup`)).json();
assert.deepEqual(JSON.parse(server.data['english-skills-v1']),records);
const rejected=await page.request.put(`${base}/api/learning-backup`,{headers:{Origin:new URL(base).origin},data:{revision:server.revision,expectedScope:server.scope,data:{'english-skills-v1':JSON.stringify([{...records[0],correct:null}])}}});
assert.equal(rejected.status(),400);
const retained=await(await page.request.get(`${base}/api/learning-backup`)).json();assert.equal(retained.revision,server.revision);assert.deepEqual(retained.data,server.data);
console.log('词形练习通过：40题、独立换句子证据、5类、来源关联、错题原题重练、提示关闭仍记帮助、最近独立结果、刷新保留、词卡隔离与320px布局。');
}finally{await browser.close();}
