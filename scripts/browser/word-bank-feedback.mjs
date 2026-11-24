import assert from 'node:assert/strict';import fs from 'node:fs';import {chromium,webkit} from 'playwright';
const base=process.env.TEST_BASE_URL||'http://localhost:3100';
const entries=JSON.parse(fs.readFileSync('src/modules/learning/word-bank-content.json','utf8')).entries;
const fresh=entries.filter(entry=>entry.foundation).slice(0,6),results=[];
for(const engine of [chromium,webkit]){
 const browser=await engine.launch(engine===chromium?{channel:process.env.PLAYWRIGHT_CHANNEL||'chrome'}:{});
 try{
  const context=await browser.newContext({viewport:{width:320,height:740}}),page=await context.newPage();
  const errors=[];page.on('pageerror',error=>errors.push(error.message));
  await page.addInitScript(()=>localStorage.setItem('english-wordbank-auto-audio-v1','off'));
  await page.goto(base);const card=page.getByRole('region',{name:'先补单词'});
  await card.getByText('这一小轮：认识 5 个新词',{exact:true}).waitFor();
  await card.getByRole('button',{name:'开始词卡学习',exact:true}).click();
  await page.evaluate(()=>{window.nativeWordSet=Storage.prototype.setItem;window.wordAttempts=[];Storage.prototype.setItem=function(key,value){if(key==='english-wordbank-v1'){window.wordAttempts.push(JSON.parse(value));throw new DOMException('quota','QuotaExceededError');}return window.nativeWordSet.call(this,key,value);};});
  await card.getByRole('button',{name:'读一遍，继续',exact:true}).click();
  await card.getByText('本次记录尚未保存，请重试；页面会保留当前答案。',{exact:true}).waitFor();
  assert.equal(await card.locator('.word-saved-step').count(),0);assert.equal(await card.getByLabel('本轮词卡进度').getAttribute('value'),'0');
  assert.equal(await page.evaluate(()=>localStorage.getItem('english-wordbank-v1')),null);
  await page.evaluate(()=>{Storage.prototype.setItem=function(key,value){if(key==='english-wordbank-v1')window.wordAttempts.push(JSON.parse(value));return window.nativeWordSet.call(this,key,value);};});
  await card.getByRole('button',{name:'读一遍，继续',exact:true}).click();
  await card.getByRole('heading',{name:fresh[1].term,exact:true}).waitFor();
  await card.locator('.word-saved-step').getByText(fresh[0].term,{exact:true}).waitFor();
  const attempts=await page.evaluate(()=>window.wordAttempts);assert.deepEqual(attempts[0],attempts[1]);
  for(const entry of fresh.slice(1,5)){await card.getByRole('heading',{name:entry.term,exact:true}).waitFor();await card.getByRole('button',{name:'读一遍，继续',exact:true}).click();}
  await card.getByRole('heading',{name:'这一轮完成了',exact:true}).waitFor();
  assert.equal(await card.getByLabel('本轮具体成果').locator('li').count(),5);assert.equal(await card.getByLabel('本轮具体成果').getByText('已认读',{exact:true}).count(),5);
  await card.getByText('复习独立答对 0 个',{exact:true}).waitFor();await card.getByText('下一轮预告',{exact:true}).waitFor();
  const saved=await page.evaluate(()=>localStorage.getItem('english-wordbank-v1'));
  assert.ok(Object.values(JSON.parse(saved).entries).every(value=>value[2]===0));
  await card.getByRole('button',{name:'继续下一轮',exact:true}).click();
  assert.equal(await card.locator('.word-saved-step').count(),0);assert.equal(await card.getByLabel('本轮词卡进度').getAttribute('value'),'0');
  await card.getByRole('button',{name:'返回今日学习',exact:true}).click();
  await page.getByRole('button',{name:'我的进步',exact:true}).click();
  const progress=page.getByRole('region',{name:'词卡学习进度'});
  await progress.getByRole('heading',{name:'再认识 5 个基础词',exact:true}).waitFor();assert.equal(await progress.getByLabel('下一小段词卡目标').getAttribute('value'),'0');
  const distribution=progress.getByLabel('词卡阶段分布');await distribution.getByText('待阶段检查',{exact:true}).waitFor();assert.equal(await distribution.locator('dd').nth(1).textContent(),'5');
  assert.equal(await page.evaluate(()=>localStorage.getItem('english-wordbank-v1')),saved);
  await progress.screenshot({path:`tmp/browser/word-nearby-${engine.name()}-320.png`,animations:'disabled'});
  await page.evaluate(()=>{localStorage.setItem('english-wordbank-v1','{}');window.dispatchEvent(new Event('english-learning-change'));});
  await progress.getByText('词卡进度暂时无法读取，请先在学习数据与备份中检查记录。',{exact:true}).waitFor();assert.equal(await progress.locator('.word-nearby-goal').count(),0);
  await page.evaluate(raw=>{localStorage.setItem('english-wordbank-v1',raw);window.dispatchEvent(new Event('english-learning-change'));},saved);
  await progress.getByRole('heading',{name:'再认识 5 个基础词',exact:true}).waitFor();
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
  const mixed=await browser.newContext({viewport:{width:320,height:740}}),p=await mixed.newPage();
  await p.addInitScript(ids=>{const now=Date.now();localStorage.setItem('english-wordbank-auto-audio-v1','off');localStorage.setItem('english-wordbank-v1',JSON.stringify({version:1,entries:Object.fromEntries(ids.map(id=>[id,[now-1000,now-1,0,0,[]]])),days:[]}));},fresh.slice(0,3).map(entry=>entry.id));
  await p.goto(base);const mixedCard=p.getByRole('region',{name:'先补单词'});await mixedCard.getByText('这一小轮：复习 3 个词，再认识 2 个新词',{exact:true}).waitFor();await mixedCard.getByRole('button',{name:'开始词卡学习',exact:true}).click();
  for(let index=0;index<3;index++){
   await mixedCard.getByRole('heading',{name:fresh[index].term,exact:true}).waitFor();
   if(index===1)await mixedCard.getByRole('button',{name:'还不认识，先看帮助',exact:true}).click();
   const options=mixedCard.locator('fieldset label');
   if(index===2){for(const option of await options.all())if((await option.textContent()).trim()!==fresh[index].meaning){await option.locator('input').check();break;}}
   else await mixedCard.getByLabel(fresh[index].meaning,{exact:true}).check();
   await mixedCard.getByRole('button',{name:'确认答案',exact:true}).click();await mixedCard.getByRole('button',{name:'继续下一个',exact:true}).click();
  }
  for(const entry of fresh.slice(3,5)){await mixedCard.getByRole('heading',{name:entry.term,exact:true}).waitFor();await mixedCard.getByRole('button',{name:'读一遍，继续',exact:true}).click();}
  await mixedCard.getByRole('heading',{name:'这一轮完成了',exact:true}).waitFor();
  const rows=mixedCard.getByLabel('本轮具体成果').locator('li');
  for(const [index,label] of ['独立答对','借助帮助','下次再练','已认读','已认读'].entries())await rows.nth(index).getByText(label,{exact:true}).waitFor();
  await mixedCard.getByText('我能独立完成词卡检查了',{exact:true}).waitFor();
  assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
  await p.screenshot({path:`tmp/browser/word-feedback-${engine.name()}-320.png`,fullPage:true,animations:'disabled'});
  await mixedCard.getByRole('button',{name:'今天先到这里',exact:true}).click();
  assert.equal(await mixedCard.getByRole('heading',{name:'这一轮完成了',exact:true}).count(),0);
  const one=await browser.newContext({viewport:{width:320,height:740}}),lastPage=await one.newPage();
  await lastPage.addInitScript(ids=>{const now=Date.now();localStorage.setItem('english-wordbank-auto-audio-v1','off');localStorage.setItem('english-wordbank-v1',JSON.stringify({version:1,entries:Object.fromEntries(ids.map(id=>[id,[now-1000,now+86400000,0,0,[]]])),days:[]}));},entries.slice(0,-1).map(entry=>entry.id));
  await lastPage.goto(base);const lastCard=lastPage.getByRole('region',{name:'先补单词'});await lastCard.getByRole('button',{name:'开始词卡学习',exact:true}).click();try { await lastCard.getByRole('button',{name:'读一遍，继续',exact:true}).click(); }
  catch(error) {
   await lastPage.screenshot({path:`tmp/browser/word-feedback-last-failure-${engine.name()}.png`,fullPage:true});
   fs.writeFileSync(`tmp/browser/word-feedback-last-failure-${engine.name()}.json`,JSON.stringify({text:await lastCard.innerText(),raw:await lastPage.evaluate(()=>localStorage.getItem('english-wordbank-v1'))},null,2));
   throw error;
  }
  await lastCard.getByRole('heading',{name:'这一轮完成了',exact:true}).waitFor();assert.equal(await lastCard.getByLabel('本轮具体成果').locator('li').count(),1);await lastCard.getByText('接下来可以休息了',{exact:true}).waitFor();assert.equal(await lastCard.getByRole('button',{name:'继续下一轮',exact:true}).count(),0);await lastCard.getByRole('button',{name:'今天先到这里',exact:true}).click();
  assert.deepEqual(errors,[]);results.push({engine:engine.name(),failedSaveNoFeedback:true,retrySameEvidence:true,roundWordsAndKinds:true,nextRoundResets:true,nearGoalReadOnly:true,damagedHidden:true,mixedOutcomes:true,lastSingleWordRound:true,mobile320:true});
 }finally{await browser.close();}
}
fs.writeFileSync('tmp/browser/word-bank-feedback-result.json',JSON.stringify({at:new Date().toISOString(),base,results},null,2));
console.log('词卡轻量反馈通过：Chrome/WebKit真实词名、保存失败无虚假成果、稳定重试、混合结果、下一轮重置、近目标只读与损坏保护、主动结束和320px。');
