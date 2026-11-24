import assert from 'node:assert/strict';
import {chromium} from 'playwright';
const browser=await chromium.launch({channel:process.env.PLAYWRIGHT_CHANNEL||'chrome'});
const base=process.env.TEST_BASE_URL||'http://localhost:3100';
try{
 const page=await browser.newPage({viewport:{width:320,height:740}});
 await page.goto(base);
 const assistedDraft='Hi Alex, I recommend the reading club. It meets on Friday in the school library. You can read stories and make friends there. I think you will enjoy it very much.';
 await page.evaluate(text=>{
  const make=(id,taskId,day,text,assisted=false)=>({id,kind:'writing',taskId,at:`2026-11-${day}T00:00:00Z`,text,assisted,correct:null,wordCount:999,contentChecklist:[true,true,true]});
  localStorage.setItem('english-skills-v1',JSON.stringify([make('new-a','recommend-activity','20',text,true),make('b','healthy-habits','21','Hi Alex.'),make('c','museum-plan','22','Hello Alex.'),make('old-a','recommend-activity','18','Old draft.'),make('legacy',undefined,'23','This legacy draft has no task ID.')]));
 },assistedDraft);
 await page.reload();await page.getByRole('button',{name:'能力训练',exact:true}).click();
 await page.getByLabel('写作训练目标',{exact:true}).getByText('已留稿 3 / 3 题 · 最近达到练习词数 1 题',{exact:true}).waitFor();
 await page.getByText('看看写作的小目标',{exact:true}).click();await page.getByLabel('写作任务进度',{exact:true}).getByText('最近 2 词 · 自评要点 3 / 3 · 未记录额外帮助',{exact:true}).first().waitFor();
 await page.locator('.cards article').filter({has:page.getByRole('heading',{name:'英文消息写作',exact:true})}).getByRole('button',{name:'开始训练',exact:true}).click();
 await page.getByRole('heading',{name:'推荐一项学校活动',exact:true}).waitFor();await page.getByRole('button',{name:'接着最近一次草稿写',exact:true}).click();
 assert.equal(await page.getByLabel('我的英文消息',{exact:true}).inputValue(),assistedDraft,'按时间恢复本题，不能混入乱序旧版或无任务旧稿');assert.equal(await page.locator('.workspace input[type=checkbox]:checked').count(),0);
 await page.getByLabel('我的英文消息',{exact:true}).fill(assistedDraft+' Please join us.');await page.getByRole('button',{name:'保存这一版',exact:true}).click();await page.getByRole('heading',{name:'这一版留下来了',exact:true}).waitFor();
 let records=await page.evaluate(()=>JSON.parse(localStorage.getItem('english-skills-v1')));assert.equal(records.length,6);assert.equal(records.at(-1).assisted,true);assert.equal(records.at(-1).taskId,'recommend-activity');
 await page.getByRole('button',{name:'回到能力训练',exact:true}).click();await page.getByLabel('写作训练目标',{exact:true}).getByText('已留稿 3 / 3 题 · 最近达到练习词数 1 题',{exact:true}).waitFor();
 await page.locator('.cards article').filter({has:page.getByRole('heading',{name:'英文消息写作',exact:true})}).getByRole('button',{name:'开始训练',exact:true}).click();await page.getByRole('heading',{name:'分享健康生活建议',exact:true}).waitFor();await page.getByRole('button',{name:'接着最近一次草稿写',exact:true}).click();await page.getByRole('button',{name:'保存这一版',exact:true}).click();await page.getByRole('heading',{name:'这一版留下来了',exact:true}).waitFor();
 records=await page.evaluate(()=>JSON.parse(localStorage.getItem('english-skills-v1')));assert.equal(records.at(-1).assisted,false,'新任务不应继承上一题支架状态');
 const legacy=await browser.newPage({viewport:{width:320,height:740}});await legacy.goto(base);await legacy.evaluate(()=>localStorage.setItem('english-skills-v1',JSON.stringify([{id:'legacy-only',kind:'writing',at:new Date().toISOString(),correct:null,assisted:true,text:'A draft without a task ID.'}])));await legacy.reload();await legacy.getByRole('button',{name:'能力训练',exact:true}).click();await legacy.getByLabel('写作训练目标',{exact:true}).getByText('已留稿 0 / 3 题 · 最近达到练习词数 0 题',{exact:true}).waitFor();await legacy.locator('.cards article').filter({has:legacy.getByRole('heading',{name:'英文消息写作',exact:true})}).getByRole('button',{name:'开始训练',exact:true}).click();assert.equal(await legacy.getByRole('button',{name:'接着最近一次草稿写',exact:true}).count(),0);assert.equal(await legacy.evaluate(()=>JSON.parse(localStorage.getItem('english-skills-v1')).length),1);
 for(const item of [page,legacy])assert.equal(await item.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
 console.log('写作恢复与进度通过：本题最近时间而非数组顺序、辅助稿续写保留标记、新任务重置、自评清单复核、正文重新计词、多版本不虚增任务、无ID旧稿不冒充本题及320px。');
}finally{await browser.close();}
