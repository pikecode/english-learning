import assert from 'node:assert/strict';
import fs from 'node:fs';
import {chromium,webkit,devices} from 'playwright';
export async function checkGrammarLesson(lessonId,engine) {
 const lesson=JSON.parse(fs.readFileSync('src/modules/learning/grammar-lessons.json','utf8')).find(item=>item.id===lessonId);
 assert.ok(lesson,`Unknown grammar lesson ${lessonId}`);assert.equal(lesson.practice.length,2);assert.equal(lesson.review.length,4);
 const useWebKit=engine==='webkit';
 const browser=await(useWebKit?webkit.launch({headless:true}):chromium.launch({channel:process.env.PLAYWRIGHT_CHANNEL||'chrome'}));
 try {
  const page=await browser.newPage({...useWebKit?devices['iPhone 13']:{},viewport:{width:320,height:740}}),errors=[];page.on('pageerror',error=>errors.push(error.message));await page.goto(process.env.TEST_BASE_URL||'http://localhost:3100');
  async function open(){await page.getByRole('button',{name:'我的进步',exact:true}).click();await page.getByLabel('查找知识点',{exact:true}).fill(lesson.title);await page.locator('.map article').filter({has:page.getByRole('heading',{name:lesson.title,exact:true})}).getByRole('button').click();}
  async function answer(questions){for(const [index,question] of questions.entries()){await page.getByRole('heading',{name:lesson.title,exact:true}).waitFor();await page.getByLabel(question.choices[question.answer],{exact:true}).check();await page.getByRole('button',{name:'确认答案',exact:true}).click();await page.getByRole('button',{name:index===0?'继续下一题':'查看学习结果',exact:true}).click();}await page.getByRole('button',{name:'回到学习地图',exact:true}).click();}
  const level=()=>page.evaluate(id=>JSON.parse(localStorage.getItem('english-learning-v1')).progress[id].level,lessonId);
  await open();await answer(lesson.practice);assert.equal(await level(),1);
  for(const [round,questions] of [lesson.review.slice(0,2),lesson.review.slice(2)].entries()){
   await page.evaluate(id=>{const state=JSON.parse(localStorage.getItem('english-learning-v1'));state.progress[id].due=new Date(Date.now()-86400000).toISOString();localStorage.setItem('english-learning-v1',JSON.stringify(state));},lessonId);await page.reload();await open();await answer(questions);assert.equal(await level(),round+2);
  }
  await page.reload();await open();await page.getByRole('button',{name:'给我一点提示',exact:true}).click();await answer(lesson.review.slice(0,2));
  const state=await page.evaluate(()=>JSON.parse(localStorage.getItem('english-learning-v1')));assert.equal(state.attempts.length,4);assert.equal(state.attempts.at(-1).hinted,true);assert.equal(state.progress[lessonId].level,0);assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);assert.deepEqual(errors,[]);
  console.log(`${useWebKit?'WebKit':'Chrome'} ${lessonId} passed: all six questions, two distinct review rounds, refresh, hinted repeat does not advance independent stage and 320px. Due dates were seeded; this is not a real delayed student trial.`);
 }finally{await browser.close();}
}
