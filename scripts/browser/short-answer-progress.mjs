import assert from 'node:assert/strict';
import fs from 'node:fs';
import {chromium} from 'playwright';
const {tasks}=JSON.parse(fs.readFileSync('src/modules/learning/short-answer-content.json','utf8'));
const total=tasks.reduce((sum,task)=>sum+task.questions.length,0);
const browser=await chromium.launch({channel:process.env.PLAYWRIGHT_CHANNEL||'chrome'});
try{
 const page=await browser.newPage({viewport:{width:320,height:740}});await page.goto(process.env.TEST_BASE_URL||'http://localhost:3100');
 await page.evaluate(task=>{
  const now=Date.now();
  const record=(index,offset,answerCheck='matched',assisted=false)=>({id:`seed-${index}-${offset}`,kind:'short-answer',taskId:task.id,questionId:task.questions[index].id,roundId:'active-round',at:new Date(now+offset).toISOString(),text:answerCheck==='needs-review'?'She goes to the library each Friday.':task.questions[index].modelAnswer,answerCheck,correct:answerCheck==='matched'?true:null,assisted});
  localStorage.setItem('english-skills-v1',JSON.stringify([{...record(0,-3000),roundId:'old-round'},record(0,-2000,'needs-review'),record(1,-1000,'matched',true),{...record(0,86400000),id:'future-task',taskId:'unknown-task'},{...record(0,86400001),id:'future-question',questionId:'unknown-question'}]));
 },tasks[0]);
 await page.reload();await page.getByRole('button',{name:'能力训练',exact:true}).click();
 await page.getByLabel('简答训练目标',{exact:true}).getByText(`已答 2 / ${total} 问 · 未看帮助且事实吻合 0 问 · 待核对 1 问`,{exact:true}).waitFor();
 await page.getByText('看看简答的小目标',{exact:true}).click();await page.getByLabel('简答任务进度',{exact:true}).getByText('未答 1 · 待核对 1 · 借助帮助且事实吻合 1 · 未看帮助且事实吻合 0 / 3',{exact:true}).waitFor();await page.getByLabel('简答任务进度',{exact:true}).getByText('She goes to the library each Friday.',{exact:true}).waitFor();
 await page.locator('.cards article').filter({has:page.getByRole('heading',{name:'短文阅读简答',exact:true})}).getByRole('button',{name:'开始训练',exact:true}).click();await page.getByRole('heading',{name:tasks[0].title,exact:true}).waitFor();await page.getByLabel(tasks[0].questions[2].question,{exact:true}).fill(tasks[0].questions[2].modelAnswer);
 await page.getByRole('button',{name:'提交并核对事实',exact:true}).click();await page.getByRole('heading',{name:'与参考事实一致',exact:true}).waitFor();await page.getByRole('button',{name:'完成本篇',exact:true}).click();await page.getByText('与参考事实一致 2 题，待核对 1 题。',{exact:true}).waitFor();
 await page.getByRole('button',{name:'回到能力训练',exact:true}).click();await page.getByLabel('简答训练目标',{exact:true}).getByText(`已答 3 / ${total} 问 · 未看帮助且事实吻合 1 问 · 待核对 1 问`,{exact:true}).waitFor();
 await page.locator('.cards article').filter({has:page.getByRole('heading',{name:'短文阅读简答',exact:true})}).getByRole('button',{name:'开始训练',exact:true}).click();await page.getByRole('heading',{name:tasks[1].title,exact:true}).waitFor();
 assert.equal(await page.evaluate(()=>JSON.parse(localStorage.getItem('english-skills-v1')).length),6,'目标隔离不删掉未知历史');assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
 console.log('简答目标通过：每问最近证据、较新待核对不被旧吻合抬高、辅助与独立分开、未知任务/问题保留但不干扰续问和下一篇、事实核对不等于质量及320px。');
}finally{await browser.close();}
