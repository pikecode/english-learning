import assert from 'node:assert/strict';
import fs from 'node:fs';
import {chromium} from 'playwright';
const {tasks}=JSON.parse(fs.readFileSync('src/modules/learning/word-form-content.json','utf8'));
const browser=await chromium.launch({channel:process.env.PLAYWRIGHT_CHANNEL||'chrome'});
try{
 const page=await browser.newPage({viewport:{width:320,height:740}});
 await page.goto(process.env.TEST_BASE_URL||'http://localhost:3100');
 await page.evaluate(tasks=>{
  const day=86400000,now=Date.now();
  const make=(index,days,correct,assisted)=>({id:`seed-${index}`,kind:'word-form',taskId:tasks[index].id,at:new Date(now-days*day).toISOString(),correct,assisted,text:tasks[index].modelAnswer});
  localStorage.setItem('english-skills-v1',JSON.stringify([make(0,5,true,false),make(5,3,true,true),make(7,2,false,false),{...make(1,10,false,false),id:'unknown',taskId:'future-unknown'}]));
 },tasks);
 await page.reload();
 await page.getByRole('button',{name:'能力训练',exact:true}).click();
 await page.locator('.cards article').filter({has:page.getByRole('heading',{name:'单词形式练习',exact:true})}).getByRole('button',{name:'开始训练',exact:true}).click();
 for(const index of [5,7]){
  await page.getByText(tasks[index].template,{exact:true}).waitFor();
  await page.getByLabel('本题安排',{exact:true}).getByText('上次这题还需巩固，隔一段时间再独立试试。',{exact:true}).waitFor();
  await page.getByLabel('英语词形',{exact:true}).fill(tasks[index].modelAnswer);
  await page.getByRole('button',{name:'检查并保存',exact:true}).click();await page.getByRole('heading',{name:'这次用对了',exact:true}).waitFor();
  const record=await page.evaluate(()=>JSON.parse(localStorage.getItem('english-skills-v1')).at(-1));
  assert.equal(record.taskId,tasks[index].id);assert.equal(record.assisted,false);assert.equal(record.correct,true);
  await page.getByRole('button',{name:'继续下一题',exact:true}).click();
 }
 await page.getByText(tasks[1].template,{exact:true}).waitFor();await page.getByText('新的小目标：试着把这个词用进句子。',{exact:true}).waitFor();
 await page.getByRole('button',{name:'回到能力训练',exact:true}).click();
 await page.getByText('已练 3 / 40 题 · 最近未看帮助答对 3 题',{exact:true}).waitFor();
 await page.getByText('看看哪类词形还需要练',{exact:true}).click();
 await page.getByLabel('词形分类进度',{exact:true}).getByText('未练 6 · 待巩固 0 · 最近未看帮助答对 2 / 8',{exact:true}).waitFor();
 assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
 assert.equal(await page.evaluate(()=>localStorage.getItem('english-wordbank-v1')),null);
 console.log('词形复习通过：到期辅助/错题优先、最久薄弱题在前、旧独立答对不抢占、完成后回到未练题、未知记录隔离、推荐不预写证据及320px。');
}finally{await browser.close();}
