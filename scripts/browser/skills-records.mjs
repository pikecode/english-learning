import assert from 'node:assert/strict';
import fs from 'node:fs';
import {chromium} from 'playwright';
const clozeTexts=JSON.parse(fs.readFileSync(new URL('../../src/modules/learning/cloze-content.json',import.meta.url),'utf8')).texts;
const first=clozeTexts[0];
const clozeTotal=clozeTexts.flatMap(text=>text.blanks).length;
const notices=JSON.parse(fs.readFileSync(new URL('../../src/modules/learning/listening-notices.json',import.meta.url),'utf8')).texts;
const total=4+notices.flatMap(n=>n.questions).length;
const base=process.env.TEST_BASE_URL || 'http://localhost:3100';
if(!['localhost','127.0.0.1','[::1]'].includes(new URL(base).hostname))throw Error('备份验证仅限本机');
const browser=await chromium.launch({channel:process.env.PLAYWRIGHT_CHANNEL || 'chrome'});
try{
 const context=await browser.newContext({viewport:{width:320,height:740},acceptDownloads:true});
 const page=await context.newPage(),other=await context.newPage();
 await page.goto(base);await other.goto(base);
 const section=page.locator('.skills-section');
 const valid={id:'valid-existing',taskId:'after-school',kind:'listening',at:new Date().toISOString(),correct:true,assisted:false};
 const invalids=['{broken',JSON.stringify([valid,{bad:true}]),JSON.stringify([valid,{...valid,correct:false}]),'{}'];
 for(const [index,raw] of invalids.entries()){
  await page.evaluate(raw=>localStorage.setItem('english-skills-v1',raw),raw);await page.reload();
  await page.getByRole('button',{name:'能力训练',exact:true}).click();
  await section.getByRole('alert').waitFor();
  assert.equal(await section.locator('[aria-label="语篇词汇目标"]').count(),0);
  assert.equal(await section.locator('[aria-label="听记练习目标"]').count(),0);
  assert.equal(await section.getByRole('region',{name:'阅读练习目标'}).count(),0);
  const buttons=section.getByRole('button',{name:'开始训练',exact:true});assert.equal(await buttons.count(),7);
  for(const button of await buttons.all())assert.equal(await button.isDisabled(),true);
  assert.equal(await page.evaluate(()=>localStorage.getItem('english-skills-v1')),raw);
  if(index===0){
   const downloadEvent=page.waitForEvent('download');
   await section.getByRole('button',{name:'导出原始训练记录',exact:true}).click();
   const download=await downloadEvent,exported=JSON.parse(fs.readFileSync(await download.path(),'utf8'));
   assert.equal(exported.raw,raw);assert.equal(exported.kind,'unverified-skill-records');assert.equal(exported.data,undefined);
   assert.match(download.suggestedFilename(),/^english-skills-recovery-/);
   assert.equal(await page.evaluate(()=>localStorage.getItem('english-skills-v1')),raw);
  }
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
 }
 // A real second-page storage change repairs the displayed state without reload.
 const repaired=JSON.stringify([valid]);await other.evaluate(raw=>localStorage.setItem('english-skills-v1',raw),repaired);
 await section.locator('[aria-label="听记练习目标"]').getByText(`已练 1 / ${total} 项 · 最近未看帮助答对 1 项`,{exact:true}).waitFor();
 assert.equal(await section.getByRole('alert').count(),0);
 await section.locator('.cards article').filter({has:page.getByRole('heading',{name:'语篇选词与首字母',exact:true})}).getByRole('button',{name:'开始训练',exact:true}).click();
 for(const blank of first.blanks)await page.locator(`#${blank.id}`).selectOption(blank.modelAnswer);
 await other.evaluate(()=>localStorage.setItem('english-skills-v1','{new-corruption'));
 await page.getByRole('button',{name:'提交本篇四个答案',exact:true}).click();
 await page.getByText('本次记录尚未保存，请重试；当前输入仍在本页。',{exact:true}).waitFor();
 assert.equal(await section.locator('.cloze-training .feedback').count(),0);
 assert.equal(await page.evaluate(()=>localStorage.getItem('english-skills-v1')),'{new-corruption');
 for(const blank of first.blanks)assert.equal(await page.locator(`#${blank.id}`).inputValue(),blank.modelAnswer);
 await other.evaluate(raw=>localStorage.setItem('english-skills-v1',raw),repaired);
 await page.getByRole('button',{name:'提交本篇四个答案',exact:true}).click();
 await page.getByRole('heading',{name:'本篇答对 4 / 4 空',exact:true}).waitFor();
 const saved=await page.evaluate(()=>JSON.parse(localStorage.getItem('english-skills-v1')));
 assert.equal(saved.length,5);assert.equal(new Set(saved.map(record=>record.id)).size,5);assert.deepEqual(saved[0],valid);
 await page.getByRole('button',{name:'回到能力训练',exact:true}).click();
 // A browser read failure is also an error, including during recovery export.
 await page.evaluate(()=>{window.originalSkillGet=Storage.prototype.getItem;Storage.prototype.getItem=function(key){if(key==='english-skills-v1')throw new DOMException('denied','SecurityError');return window.originalSkillGet.call(this,key);};window.dispatchEvent(new StorageEvent('storage',{key:'english-skills-v1'}));});
 await section.getByRole('alert').waitFor();
 await section.getByRole('button',{name:'导出原始训练记录',exact:true}).click();
 await page.getByText('原始训练记录无法导出，请检查浏览器存储设置。',{exact:true}).waitFor();
 await page.evaluate(()=>{Storage.prototype.getItem=window.originalSkillGet;window.dispatchEvent(new StorageEvent('storage',{key:'english-skills-v1'}));});
 await section.locator('[aria-label="语篇词汇目标"]').getByText(`已练 4 / ${clozeTotal} 空 · 最近未看帮助答对 4 空`,{exact:true}).waitFor();
 assert.equal(await section.getByRole('alert').count(),0);
 const current=await(await page.request.get(`${base}/api/learning-backup`)).json();
 const stored=await page.request.put(`${base}/api/learning-backup`,{headers:{Origin:new URL(base).origin},data:{revision:current.revision,expectedScope:current.scope,data:{'english-skills-v1':JSON.stringify(saved)}}});
 assert.ok(stored.ok(),await stored.text());
 const server=await(await page.request.get(`${base}/api/learning-backup`)).json();
 const rejected=await page.request.put(`${base}/api/learning-backup`,{headers:{Origin:new URL(base).origin},data:{revision:server.revision,expectedScope:server.scope,data:{'english-skills-v1':JSON.stringify([valid,{...valid,correct:false}])}}});
 assert.equal(rejected.status(),400);
 const retained=await(await page.request.get(`${base}/api/learning-backup`)).json();assert.equal(retained.revision,server.revision);assert.deepEqual(retained.data,server.data);
 console.log('能力记录保护通过：损坏/混合无效/同ID冲突不假报零、禁新任务、原始文件精确导出、第二页修复恢复、已开任务失败保留输入与重试、读取失败导出提示、服务端拒绝同ID矛盾且保留原修订及320px。');
}finally{await browser.close();}
