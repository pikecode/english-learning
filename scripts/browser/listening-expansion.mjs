import assert from 'node:assert/strict';
import fs from 'node:fs';
import {chromium} from 'playwright';
const {texts}=JSON.parse(fs.readFileSync(new URL('../../src/modules/learning/listening-notices.json',import.meta.url),'utf8'));
const base=process.env.TEST_BASE_URL || 'http://localhost:3100';
if(!['localhost','127.0.0.1','[::1]'].includes(new URL(base).hostname))throw Error('听记备份检查仅限本机');
const browser=await chromium.launch({channel:process.env.PLAYWRIGHT_CHANNEL || 'chrome'});
try{
 const page=await browser.newPage({viewport:{width:320,height:740}}),errors=[];
 page.on('pageerror',error=>errors.push(error.message));
 await page.addInitScript(()=>{const NativeAudio=window.Audio;window.expansionPlayers=[];window.Audio=function(...args){const audio=new NativeAudio(...args);window.expansionPlayers.push(audio);return audio;};window.Audio.prototype=NativeAudio.prototype;});
 await page.goto(base);
 await page.evaluate(texts=>{
  const ids=['after-school','borrow-book','save-resources','carry-books',...texts.slice(0,2).flatMap(t=>t.questions.map(q=>q.id))];
  localStorage.setItem('english-skills-v1',JSON.stringify(ids.map((taskId,index)=>({id:`existing-${index}`,kind:'listening',taskId,at:new Date(Date.now()-86400000+index).toISOString(),correct:true,assisted:false}))));
 },texts);
 await page.reload();
 async function begin(){await page.getByRole('button',{name:'能力训练',exact:true}).click();await page.locator('.cards article').filter({has:page.getByRole('heading',{name:'听记关键信息',exact:true})}).getByRole('button',{name:'开始训练',exact:true}).click();}
 await begin();
 async function submit(notice,values,correct){
  await page.getByRole('heading',{name:notice.title,exact:true}).waitFor();
  assert.equal(await page.locator('.notice-listening input').count(),3);
  for(const [index,question] of notice.questions.entries())await page.getByLabel(question.template,{exact:true}).fill(values[index]);
  assert.equal(await page.getByRole('button',{name:'提交三条听记',exact:true}).isDisabled(),true);
  const before=await page.evaluate(()=>window.expansionPlayers.length);
  await page.getByRole('button',{name:'播放通知',exact:true}).click();
  await page.waitForFunction(index=>window.expansionPlayers[index]?.ended===true,before,{timeout:60000});
  assert.equal(await page.evaluate(()=>window.expansionPlayers.length),before+1);
  await page.getByRole('button',{name:'提交三条听记',exact:true}).click();
  await page.getByRole('heading',{name:`已记录 ${correct} / 3 条正确信息`,exact:true}).waitFor();
  for(const q of notice.questions)await page.locator('.notice-listening .feedback').getByText(q.evidence,{exact:true}).first().waitFor();
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
  return page.evaluate(()=>JSON.parse(localStorage.getItem('english-skills-v1')).slice(-3));
 }
 const wallet=texts.find(t=>t.id==='lost-wallet-office'),volunteers=texts.find(t=>t.id==='park-volunteers');
 let records=await submit(wallet,['hall','3:45','card'],2);
 assert.deepEqual(records.map(r=>r.correct),[false,true,true]);assert.ok(records.every(r=>!r.assisted));
 await page.getByRole('button',{name:'看懂了，再练这段通知',exact:true}).click();
 await page.getByText('需要帮助，查看文字稿',{exact:true}).click();await page.getByText(wallet.translation,{exact:true}).waitFor();
 await page.getByText('需要帮助，查看文字稿',{exact:true}).click();
 records=await submit(wallet,['office','a quarter to four','card'],3);assert.ok(records.every(r=>r.correct&&r.assisted));
 await page.getByRole('button',{name:'继续下一项听记',exact:true}).click();
 await page.getByRole('heading',{name:volunteers.title,exact:true}).waitFor();
 await page.reload();await begin();
 records=await submit(volunteers,['09：20','NORTH','gloves'],3);assert.ok(records.every(r=>r.correct&&!r.assisted));
 const all=await page.evaluate(()=>JSON.parse(localStorage.getItem('english-skills-v1')));
 assert.equal(all.length,19);assert.equal(new Set(all.map(r=>r.id)).size,19);
 const current=await(await page.request.get(`${base}/api/learning-backup`)).json();
 const saved=await page.request.put(`${base}/api/learning-backup`,{headers:{Origin:new URL(base).origin},data:{revision:current.revision,expectedScope:current.scope,data:{'english-skills-v1':JSON.stringify(all)}}});
 assert.ok(saved.ok(),await saved.text());
 const restored=await(await page.request.get(`${base}/api/learning-backup`)).json();assert.deepEqual(JSON.parse(restored.data['english-skills-v1']),all);
 fs.mkdirSync('tmp/browser',{recursive:true});await page.screenshot({path:'tmp/browser/listening-expansion-320.png',fullPage:true});
 assert.deepEqual(errors,[]);
 console.log('新增通知听记通过：旧十条续新通知、三次真实完整音频、地点干扰与时间变体、整组辅助纠错不跳段、刷新续组、19条备份恢复及320px布局。');
}finally{await browser.close();}
