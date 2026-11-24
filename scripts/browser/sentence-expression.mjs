import assert from 'node:assert/strict';import fs from 'node:fs';import {chromium,webkit} from 'playwright';
const base=process.env.TEST_BASE_URL||'http://localhost:3100',tasks=JSON.parse(fs.readFileSync('src/modules/learning/sentence-expression-content.json','utf8')).tasks,results=[];
for(const engine of [chromium,webkit]){
 const browser=await engine.launch(engine===chromium?{channel:process.env.PLAYWRIGHT_CHANNEL||'chrome'}:{});
 try{
  const context=await browser.newContext({viewport:{width:320,height:740}}),page=await context.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.goto(base);await page.getByRole('button',{name:'能力训练',exact:true}).click();
  const entry=page.getByRole('region',{name:'整句改写目标'});await entry.getByText('已练 0 / 8 题 · 未额外看提示参考吻合 0 题',{exact:true}).waitFor();
  assert.equal(await page.evaluate(()=>localStorage.getItem('english-sentences-v1')),null);
  await entry.getByRole('button',{name:'开始整句改写',exact:true}).click();const form=page.getByRole('region',{name:'整句改写练习'});
  await form.getByText('新的小目标：根据要求改写一整句。',{exact:true}).waitFor();await form.getByText(tasks[0].translation,{exact:true}).waitFor();
  await form.getByLabel('改写后的完整句子',{exact:true}).fill('  SHE   ISN’T ready!  ');
  await page.evaluate(()=>{window.sentenceNativeSet=Storage.prototype.setItem;window.sentenceWrites=[];Storage.prototype.setItem=function(key,value){if(key==='english-sentences-v1'){window.sentenceWrites.push(JSON.parse(value));throw new DOMException('quota','QuotaExceededError');}return window.sentenceNativeSet.call(this,key,value);};});
  await form.getByRole('button',{name:'检查并保存句子',exact:true}).click();await form.getByText('本次句子记录尚未保存，请重试；当前输入仍保留。',{exact:true}).waitFor();
  assert.equal(await form.locator('.sentence-feedback').count(),0);assert.equal(await form.getByLabel('改写后的完整句子',{exact:true}).inputValue(),'  SHE   ISN’T ready!  ');assert.equal(await page.evaluate(()=>localStorage.getItem('english-sentences-v1')),null);
  await page.evaluate(()=>{Storage.prototype.setItem=function(key,value){if(key==='english-sentences-v1')window.sentenceWrites.push(JSON.parse(value));return window.sentenceNativeSet.call(this,key,value);};});
  await form.getByRole('button',{name:'检查并保存句子',exact:true}).click();await form.getByRole('heading',{name:'与参考句吻合',exact:true}).waitFor();
  const writes=await page.evaluate(()=>window.sentenceWrites);assert.deepEqual(writes[0],writes[1]);assert.equal(writes[1].attempts[0].elapsedMs,null);assert.equal(writes[1].attempts[0].assisted,false);
  await page.evaluate(()=>{Storage.prototype.setItem=window.sentenceNativeSet;});
  await form.getByRole('button',{name:'继续下一句',exact:true}).click();await form.getByText(tasks[1].original,{exact:true}).waitFor();
  await form.getByLabel('改写后的完整句子',{exact:true}).fill('Tom does not plays tennis after school.');await form.getByRole('button',{name:'检查并保存句子',exact:true}).click();await form.getByRole('heading',{name:'表达已留下，看看参考',exact:true}).waitFor();
  await form.getByRole('button',{name:'看懂了，再试这句',exact:true}).click();await form.getByLabel('改写后的完整句子',{exact:true}).fill(tasks[1].modelAnswer);await form.getByRole('button',{name:'检查并保存句子',exact:true}).click();await form.getByRole('heading',{name:'与参考句吻合',exact:true}).waitFor();
  await form.getByLabel('选择练习',{exact:true}).selectOption('0');await form.getByLabel('改写后的完整句子',{exact:true}).fill(tasks[0].modelAnswer);await form.getByRole('button',{name:'检查并保存句子',exact:true}).click();await form.getByRole('heading',{name:'与参考句吻合',exact:true}).waitFor();
  let state=await page.evaluate(()=>JSON.parse(localStorage.getItem('english-sentences-v1')));assert.equal(state.attempts.length,4);assert.equal(state.attempts[1].check,'needs-review');assert.equal(state.attempts[2].assisted,true);assert.equal(state.attempts[3].assisted,true);
  await form.getByLabel('选择练习',{exact:true}).selectOption('2');await form.getByRole('button',{name:'先读懂原句里的词',exact:true}).click();await form.getByRole('button',{name:'收起原句词义',exact:true}).waitFor();await form.getByRole('button',{name:'收起原句词义',exact:true}).click();
  assert.equal((await page.evaluate(()=>JSON.parse(localStorage.getItem('english-sentences-v1')))).attempts.length,4);
  await page.reload();await page.getByRole('button',{name:'能力训练',exact:true}).click();await entry.getByText('已练 2 / 8 题 · 未额外看提示参考吻合 0 题',{exact:true}).waitFor();await entry.getByRole('button',{name:'开始整句改写',exact:true}).click();await form.getByText(tasks[2].original,{exact:true}).waitFor();
  await form.getByLabel('改写后的完整句子',{exact:true}).fill(tasks[2].modelAnswer);await form.getByRole('button',{name:'检查并保存句子',exact:true}).click();await form.getByRole('heading',{name:'与参考句吻合',exact:true}).waitFor();assert.equal((await page.evaluate(()=>JSON.parse(localStorage.getItem('english-sentences-v1')))).attempts.at(-1).assisted,true);
  for(let index=3;index<8;index++){
   await form.getByLabel('选择练习',{exact:true}).selectOption(String(index));await form.getByText(tasks[index].translation,{exact:true}).waitFor();await form.getByLabel('改写后的完整句子',{exact:true}).fill(tasks[index].modelAnswer);await form.getByRole('button',{name:'检查并保存句子',exact:true}).click();await form.getByRole('heading',{name:'与参考句吻合',exact:true}).waitFor();
  }
  state=await page.evaluate(()=>JSON.parse(localStorage.getItem('english-sentences-v1')));assert.equal(state.attempts.length,10);assert.equal(await page.evaluate(()=>localStorage.getItem('english-learning-v1')),null);assert.equal(await page.evaluate(()=>localStorage.getItem('english-wordbank-v1')),null);
  await form.getByRole('button',{name:'返回能力训练',exact:true}).click();await entry.getByText('已练 8 / 8 题 · 未额外看提示参考吻合 5 题',{exact:true}).waitFor();await entry.getByText('看看四个句型目标',{exact:true}).click();assert.equal(await entry.locator('.sentence-goals li').count(),4);
  await entry.getByText('查看句子练习记录 · 10 次',{exact:true}).click();await entry.locator('.sentence-history').getByText('你的表达：  SHE   ISN’T ready!  ',{exact:true}).waitFor();
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);await page.screenshot({path:`tmp/browser/sentences-${engine.name()}-320.png`,fullPage:true,animations:'disabled'});
  const current=await(await page.request.get(`${base}/api/learning-backup`)).json();const stored=await page.request.put(`${base}/api/learning-backup`,{headers:{Origin:new URL(base).origin},data:{revision:current.revision,expectedScope:current.scope,data:{'english-sentences-v1':JSON.stringify(state)}}});assert.ok(stored.ok(),`Backup status ${stored.status()}`);
  const backup=await(await page.request.get(`${base}/api/learning-backup`)).json();assert.deepEqual(JSON.parse(backup.data['english-sentences-v1']),state);
  const invalid={...state,attempts:[...state.attempts,{...state.attempts[0],text:'Changed text',check:'needs-review'}]};const refused=await page.request.put(`${base}/api/learning-backup`,{headers:{Origin:new URL(base).origin},data:{revision:backup.revision,expectedScope:backup.scope,data:{'english-sentences-v1':JSON.stringify(invalid)}}});assert.equal(refused.status(),400);assert.equal((await(await page.request.get(`${base}/api/learning-backup`)).json()).revision,backup.revision);
  await page.getByRole('button',{name:'我的进步',exact:true}).click();await page.getByRole('heading',{name:'我的学习足迹',exact:true}).waitFor();await page.getByText('整句改写 · do/does句的一般疑问',{exact:true}).first().waitFor();
  const raw=JSON.stringify(state);await page.getByRole('button',{name:'能力训练',exact:true}).click();await page.evaluate(()=>{localStorage.setItem('english-sentences-v1','{bad');window.dispatchEvent(new Event('english-learning-change'));});await entry.getByRole('alert').waitFor();assert.equal(await entry.getByRole('button',{name:'开始整句改写',exact:true}).count(),0);assert.equal(await page.evaluate(()=>localStorage.getItem('english-sentences-v1')),'{bad');
  await page.evaluate(raw=>{localStorage.setItem('english-sentences-v1',raw);window.dispatchEvent(new Event('english-learning-change'));},raw);await entry.getByText('已练 8 / 8 题 · 未额外看提示参考吻合 5 题',{exact:true}).waitFor();
  assert.deepEqual(errors,[]);results.push({engine:engine.name(),allEightTasks:true,failedSaveNoReference:true,stableRetry:true,rawInputPreserved:true,helpAcrossRefresh:true,goalsDeduplicated:true,history:true,apiBackup:true,invalidBackupRejected:true,otherLearningUnchanged:true,damagedProtected:true,mobile320:true});
 }finally{await browser.close();}
}
fs.writeFileSync('tmp/browser/sentence-expression-result.json',JSON.stringify({at:new Date().toISOString(),base,results},null,2));console.log('整句改写流程通过：Chrome/WebKit八题、失败与稳定重试、原始输入、提示跨刷新、参考核对、目标/历史/足迹、真实备份与非法拒绝、损坏保护和320px。');
