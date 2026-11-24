import assert from 'node:assert/strict';
import fs from 'node:fs';
import {chromium} from 'playwright';
const {tasks}=JSON.parse(fs.readFileSync(new URL('../../src/modules/learning/short-answer-content.json',import.meta.url),'utf8'));
const browser=await chromium.launch({channel:process.env.PLAYWRIGHT_CHANNEL || 'chrome'});
try {
 const page=await browser.newPage({viewport:{width:320,height:740}});
 // Simulate the secure-context UUID API being absent on a phone's LAN HTTP connection.
 await page.addInitScript(()=>Object.defineProperty(crypto,'randomUUID',{value:undefined,configurable:true}));
 const errors=[];page.on('pageerror',error=>errors.push(error.message));
 await page.goto(process.env.TEST_BASE_URL || 'http://localhost:3100');
 async function enter() {
  await page.getByRole('button',{name:'能力训练',exact:true}).click();
  await page.locator('.cards article').filter({has:page.getByRole('heading',{name:'短文阅读简答',exact:true})}).getByRole('button',{name:'开始训练',exact:true}).click();
 }
 const answer=()=>page.locator('#short-answer-input');
 await enter();
 await page.getByRole('heading',{name:tasks[0].title,exact:true}).waitFor();
 await answer().fill(' EVERY   FRIDAY! ');
 await page.getByRole('button',{name:'提交并核对事实',exact:true}).click();
 await page.getByRole('heading',{name:'与参考事实一致',exact:true}).waitFor();
 await page.reload();await enter();
 await page.getByLabel('What is the book about?',{exact:true}).waitFor();
 await page.getByText('查看本篇已提交的回答',{exact:true}).click();
 await page.getByText('我的回答：EVERY   FRIDAY!',{exact:true}).waitFor();
 await page.getByText('看不懂，先看中文和词义',{exact:true}).click();
 await page.getByText(tasks[0].sentences[0].zh,{exact:true}).waitFor();
 await answer().fill('The story describes animals.');
 await page.getByRole('button',{name:'提交并核对事实',exact:true}).click();
 await page.getByRole('heading',{name:'答案已保存，待核对',exact:true}).waitFor();
 await page.getByRole('button',{name:'继续下一问',exact:true}).click();
 assert.equal(await page.locator('.short-answer-training details.learning-help').getAttribute('open'),null);
 await answer().fill('Her brother.');
 await page.evaluate(()=>{window.originalSkillSetItem=Storage.prototype.setItem;Storage.prototype.setItem=function(key,value){if(key==='english-skills-v1')throw new DOMException('Full','QuotaExceededError');return window.originalSkillSetItem.call(this,key,value);};});
 await page.getByRole('button',{name:'提交并核对事实',exact:true}).click();
 await page.getByText('本次记录尚未保存，请重试；当前输入仍在本页。',{exact:true}).waitFor();
 assert.equal(await answer().isEnabled(),true);
 assert.equal(await page.evaluate(()=>JSON.parse(localStorage.getItem('english-skills-v1')).length),2);
 await page.evaluate(()=>{Storage.prototype.setItem=window.originalSkillSetItem;});
 await page.getByRole('button',{name:'提交并核对事实',exact:true}).click();
 await page.getByRole('heading',{name:'与参考事实一致',exact:true}).waitFor();
 await page.getByRole('button',{name:'完成本篇',exact:true}).click();
 await page.getByText('与参考事实一致 2 题，待核对 1 题。',{exact:true}).waitFor();
 const initial=await page.evaluate(()=>JSON.parse(localStorage.getItem('english-skills-v1')));
 assert.equal(initial[1].correct,null);assert.equal(initial[1].assisted,true);assert.equal(initial[2].assisted,false);
 assert.equal(new Set(initial.map(record=>record.id)).size,3);
 for(const task of tasks.slice(1)) {
  await page.getByRole('button',{name:'回到能力训练',exact:true}).click();
  await page.locator('.cards article').filter({has:page.getByRole('heading',{name:'短文阅读简答',exact:true})}).getByRole('button',{name:'开始训练',exact:true}).click();
  await page.getByRole('heading',{name:task.title,exact:true}).waitFor();
  for(const [index,question] of task.questions.entries()) {
   await answer().fill(question.modelAnswer);
   await page.getByRole('button',{name:'提交并核对事实',exact:true}).click();
   await page.getByRole('heading',{name:'与参考事实一致',exact:true}).waitFor();
   for(const evidence of question.evidenceSentences ?? [question.evidenceSentence])await page.getByLabel('简答原文依据',{exact:true}).getByText(task.sentences[evidence].en,{exact:true}).waitFor();
   await page.getByRole('button',{name:index===2?'完成本篇':'继续下一问',exact:true}).click();
  }
 }
 assert.equal(await page.evaluate(()=>JSON.parse(localStorage.getItem('english-skills-v1')).length),tasks.reduce((sum,task)=>sum+task.questions.length,0));
 const baseUrl=process.env.TEST_BASE_URL || 'http://localhost:3100';
 if (!['localhost','127.0.0.1','[::1]'].includes(new URL(baseUrl).hostname)) throw Error('服务端备份检查仅允许本地地址');
 const currentResponse=await page.request.get(`${baseUrl}/api/learning-backup`);
 assert.ok(currentResponse.ok());const current=await currentResponse.json();
 const raw=await page.evaluate(()=>localStorage.getItem('english-skills-v1'));
 const persisted=await page.request.put(`${baseUrl}/api/learning-backup`,{headers:{Origin:new URL(baseUrl).origin},data:{revision:current.revision,expectedScope:current.scope,data:{'english-skills-v1':raw}}});
 assert.ok(persisted.ok(),await persisted.text());
 const restored=await (await page.request.get(`${baseUrl}/api/learning-backup`)).json();
 const restoredRecords=JSON.parse(restored.data['english-skills-v1']);
 assert.equal(restoredRecords.length,tasks.reduce((sum,task)=>sum+task.questions.length,0));assert.equal(restoredRecords[1].answerCheck,'needs-review');assert.equal(restoredRecords[1].correct,null);
 assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
 assert.deepEqual(errors,[]);
 console.log('阅读简答通过：五篇十五题、合理改写保留待核对、辅助标记重置、刷新续题与历史答案、保存失败重试、HTTP兼容ID、服务端备份保留待核对状态、320px布局。');
} finally {await browser.close();}
