import assert from 'node:assert/strict';
import fs from 'node:fs';
import {chromium} from 'playwright';
const {texts}=JSON.parse(fs.readFileSync('src/modules/learning/reading-text-content.json','utf8'));
const poster=texts.find(text=>text.id==='fix-share-poster');
const total=4+texts.reduce((sum,text)=>sum+text.questions.length,0);
const browser=await chromium.launch({channel:process.env.PLAYWRIGHT_CHANNEL||'chrome'});
try{
 const page=await browser.newPage({viewport:{width:320,height:740}});
 await page.goto(process.env.TEST_BASE_URL||'http://localhost:3100');
 await page.evaluate(poster=>{
  const now=Date.now(),day=86400000;
  const make=(taskId,days,correct=true,assisted=false)=>({id:`seed-${taskId}`,kind:'reading',taskId,at:new Date(now-days*day).toISOString(),correct,assisted});
  const records=['basketball-place','basketball-signup','reading-bring','thursday-activity'].map(id=>make(id,5));
  records.push(make(poster.questions[0].id,3,true,true),make(poster.questions[1].id,2,false),make('future-unknown-reading',10,false));
  localStorage.setItem('english-skills-v1',JSON.stringify(records));
 },poster);
 await page.reload();await page.getByRole('button',{name:'能力训练',exact:true}).click();
 await page.getByLabel('阅读训练目标',{exact:true}).getByText(`已练 6 / ${total} 题 · 最近未看帮助答对 4 题 · 到期巩固 2 题`,{exact:true}).waitFor();
 const before=await page.evaluate(()=>localStorage.getItem('english-skills-v1'));
 await page.locator('.cards article').filter({has:page.getByRole('heading',{name:'图表与短文阅读',exact:true})}).getByRole('button',{name:'开始训练',exact:true}).click();
 assert.equal(await page.evaluate(()=>localStorage.getItem('english-skills-v1')),before,'推荐不能预先写入完成证据');
 for(const question of poster.questions.slice(0,2)){
  await page.getByRole('group',{name:question.question,exact:true}).waitFor();await page.getByLabel('阅读安排',{exact:true}).getByText('上次这题还需巩固，隔一段时间再独立读一遍。',{exact:true}).waitFor();
  await page.getByRole('radio',{name:question.choices[question.answer],exact:true}).check();await page.getByRole('button',{name:'检查阅读',exact:true}).click();await page.getByRole('heading',{name:question.success,exact:true}).waitFor();
  const record=await page.evaluate(()=>JSON.parse(localStorage.getItem('english-skills-v1')).at(-1));assert.equal(record.taskId,question.id);assert.equal(record.correct,true);assert.equal(record.assisted,false);
  await page.getByRole('button',{name:'继续下一题',exact:true}).click();
 }
 await page.getByRole('group',{name:texts[0].questions[0].question,exact:true}).waitFor();await page.getByLabel('阅读安排',{exact:true}).getByText('继续一个新的阅读小目标。',{exact:true}).waitFor();
 await page.getByRole('button',{name:'回到能力训练',exact:true}).click();await page.getByLabel('阅读训练目标',{exact:true}).getByText(`已练 6 / ${total} 题 · 最近未看帮助答对 6 题 · 到期巩固 0 题`,{exact:true}).waitFor();
 await page.reload();await page.getByRole('button',{name:'能力训练',exact:true}).click();await page.getByLabel('阅读训练目标',{exact:true}).getByText(`已练 6 / ${total} 题 · 最近未看帮助答对 6 题 · 到期巩固 0 题`,{exact:true}).waitFor();
 assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
 console.log('阅读复习通过：到期辅助/错题优先、最久薄弱题在前、原独立题不抢占、独立复习解除薄弱后继续新题、未知ID不计目标、推荐不写证据、刷新与320px。');
}finally{await browser.close();}
