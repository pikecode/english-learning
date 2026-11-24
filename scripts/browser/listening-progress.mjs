import assert from 'node:assert/strict';
import fs from 'node:fs';
import {chromium} from 'playwright';
const {texts}=JSON.parse(fs.readFileSync(new URL('../../src/modules/learning/listening-notices.json',import.meta.url),'utf8'));
const total=4+texts.flatMap(t=>t.questions).length;
const browser=await chromium.launch({channel:process.env.PLAYWRIGHT_CHANNEL || 'chrome'});
try{
 const page=await browser.newPage({viewport:{width:320,height:740}});
 await page.goto(process.env.TEST_BASE_URL || 'http://localhost:3100');
 const at=Date.now(),record=(id,taskId,offset,assisted=false)=>({id,taskId,kind:'listening',at:new Date(at+offset).toISOString(),correct:true,assisted});
 const records=[record('first','after-school',-2),record('first-help','after-school',1,true),record('second','borrow-book',0),record('parallel-a','save-resources',2),record('parallel-b','save-resources',2,true),record('unknown','future-task',3),record('legacy',undefined,4),{...record('wrong-kind','carry-books',5),kind:'reading'}];
 for(const sample of [records,[...records].reverse()]){
  const raw=JSON.stringify(sample);await page.evaluate(raw=>localStorage.setItem('english-skills-v1',raw),raw);await page.reload();
  await page.getByRole('button',{name:'能力训练',exact:true}).click();
  await page.locator('[aria-label="听记练习目标"]').getByText(`已练 3 / ${total} 项 · 最近未看帮助答对 1 项`,{exact:true}).waitFor();
  assert.equal(await page.evaluate(()=>localStorage.getItem('english-skills-v1')),raw,'查看进度不写学习证据');
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
 }
 fs.mkdirSync('tmp/browser',{recursive:true});await page.screenshot({path:'tmp/browser/listening-progress-320.png',fullPage:true});
 console.log('听记目标通过：不同信息项去重、最新辅助不算独立、并行同时间保守且与顺序无关、未知和旧无ID不猜测、只读统计及320px布局。');
}finally{await browser.close();}
