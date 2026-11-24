import assert from 'node:assert/strict';
import fs from 'node:fs';
import {chromium} from 'playwright';
const {texts}=JSON.parse(fs.readFileSync(new URL('../../src/modules/learning/cloze-content.json',import.meta.url),'utf8'));
const browser=await chromium.launch({channel:process.env.PLAYWRIGHT_CHANNEL || 'chrome'});
try {
 const page=await browser.newPage({viewport:{width:320,height:740}});
 await page.goto(process.env.TEST_BASE_URL || 'http://localhost:3100');
 await page.evaluate(texts=>{
  const records=texts.slice(0,2).flatMap(text=>text.blanks.map((blank,index)=>({id:`seed-${blank.id}`,kind:'cloze',taskId:blank.id,at:new Date(Date.now()-86400000+index).toISOString(),correct:true,assisted:false,text:blank.modelAnswer})));
  localStorage.setItem('english-skills-v1',JSON.stringify(records));
 },texts);
 await page.reload();
 async function begin(){
  await page.getByRole('button',{name:'能力训练',exact:true}).click();
  await page.locator('.cards article').filter({has:page.getByRole('heading',{name:'语篇选词与首字母',exact:true})}).getByRole('button',{name:'开始训练',exact:true}).click();
 }
 await begin();
 for(const text of texts.slice(2)){
  await page.getByRole('heading',{name:text.title,exact:true}).waitFor();
  if(text.mode==='initial-letter'){
   await page.reload();await begin();await page.getByRole('heading',{name:text.title,exact:true}).waitFor();
   await page.getByText('看不懂，查看中文和词义',{exact:true}).click();
   for(const sentence of text.sentences)await page.getByText(sentence.zh,{exact:true}).waitFor();
   await page.getByText('看不懂，查看中文和词义',{exact:true}).click();
  }
  for(const blank of text.blanks){
   const input=page.locator(`#${blank.id}`);
   if(text.mode==='word-pool')await input.selectOption(blank.modelAnswer);
   else await input.fill(blank.answers.at(-1).slice(1));
  }
  await page.getByRole('button',{name:'提交本篇四个答案',exact:true}).click();
  await page.getByRole('heading',{name:'本篇答对 4 / 4 空',exact:true}).waitFor();
  const records=await page.evaluate(()=>JSON.parse(localStorage.getItem('english-skills-v1')));
  const actual=records.filter(r=>text.blanks.some(b=>b.id===r.taskId));
  assert.equal(actual.length,4);assert.ok(actual.every(r=>r.correct&&r.assisted===(text.mode==='initial-letter')));
  for(const blank of text.blanks)await page.locator('.cloze-training .feedback').getByText(blank.explanation,{exact:true}).waitFor();
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
  await page.getByRole('button',{name:'继续下一篇词汇练习',exact:true}).click();
 }
 await page.getByRole('button',{name:'回到能力训练',exact:true}).click();
 const total=texts.flatMap(text=>text.blanks).length, assisted=texts.slice(2).filter(text=>text.mode==='initial-letter').flatMap(text=>text.blanks).length;
 await page.locator('[aria-label="语篇词汇目标"]').getByText(`已练 ${total} / ${total} 空 · 最近未看帮助答对 ${total-assisted} 空`,{exact:true}).waitFor();
 assert.equal(await page.evaluate(()=>localStorage.getItem('english-wordbank-v1')),null);
 fs.mkdirSync('tmp/browser',{recursive:true});await page.screenshot({path:'tmp/browser/cloze-expansion-320.png',fullPage:true});
 console.log('扩展语篇词汇通过：旧记录续接新增任务、首字母部分输入与同义表达、中文帮助关闭仍记辅助、刷新续篇、动态空数目标、词卡证据隔离与320px布局。');
}finally{await browser.close();}
