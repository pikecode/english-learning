import assert from 'node:assert/strict';
import fs from 'node:fs';
import {chromium} from 'playwright';
const {texts}=JSON.parse(fs.readFileSync('src/modules/learning/cloze-content.json','utf8'));
const target=texts[2],total=texts.flatMap(text=>text.blanks).length;
const browser=await chromium.launch({channel:process.env.PLAYWRIGHT_CHANNEL||'chrome'});
try{
 const page=await browser.newPage({viewport:{width:320,height:740}});await page.goto(process.env.TEST_BASE_URL||'http://localhost:3100');
 await page.evaluate(target=>{const record={id:'due-cloze',kind:'cloze',taskId:target.blanks[0].id,at:new Date(Date.now()-3*86400000).toISOString(),correct:false,assisted:false,text:'unknown'};localStorage.setItem('english-skills-v1',JSON.stringify([record,{...record,id:'unknown-old',taskId:'unknown-cloze-task'}]));},target);
 await page.reload();await page.getByRole('button',{name:'能力训练',exact:true}).click();await page.getByLabel('语篇词汇到期巩固',{exact:true}).getByText('到期巩固 1 空，按整篇复习。',{exact:true}).waitFor();
 const before=await page.evaluate(()=>localStorage.getItem('english-skills-v1'));await page.locator('.cards article').filter({has:page.getByRole('heading',{name:'语篇选词与首字母',exact:true})}).getByRole('button',{name:'开始训练',exact:true}).click();await page.getByRole('heading',{name:target.title,exact:true}).waitFor();assert.equal(await page.evaluate(()=>localStorage.getItem('english-skills-v1')),before);await page.getByLabel('语篇词汇安排',{exact:true}).getByText('这篇有到期的薄弱词，再读整篇独立试试。',{exact:true}).waitFor();
 for(const blank of target.blanks){const input=page.locator(`#${blank.id}`);if(target.mode==='word-pool')await input.selectOption(blank.modelAnswer);else await input.fill(blank.modelAnswer);}
 await page.getByRole('button',{name:'提交本篇四个答案',exact:true}).click();await page.getByRole('heading',{name:'本篇答对 4 / 4 空',exact:true}).waitFor();const records=await page.evaluate(()=>JSON.parse(localStorage.getItem('english-skills-v1')));assert.equal(records.length,6);assert.ok(records.slice(-4).every(record=>record.correct&&!record.assisted));
 await page.getByRole('button',{name:'继续下一篇词汇练习',exact:true}).click();await page.getByRole('heading',{name:texts[0].title,exact:true}).waitFor();await page.getByLabel('语篇词汇安排',{exact:true}).getByText('继续一篇新的语篇词汇练习。',{exact:true}).waitFor();
 await page.getByRole('button',{name:'回到能力训练',exact:true}).click();await page.getByLabel('语篇词汇目标',{exact:true}).getByText(`已练 4 / ${total} 空 · 最近未看帮助答对 4 空`,{exact:true}).waitFor();assert.equal(await page.getByLabel('语篇词汇到期巩固',{exact:true}).count(),0);assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
 console.log('Cloze review passed: one due blank brings back the whole text, four answers saved together, independent completion clears weakness, then unseen text, unknown record retained but ignored, read-only recommendation and 320px.');
}finally{await browser.close();}
