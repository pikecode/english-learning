import assert from 'node:assert/strict';
import fs from 'node:fs';
import {chromium} from 'playwright';
const notice=JSON.parse(fs.readFileSync('src/modules/learning/listening-notices.json','utf8')).texts[0];
const browser=await chromium.launch({channel:process.env.PLAYWRIGHT_CHANNEL||'chrome'});
try{
 const page=await browser.newPage({viewport:{width:320,height:740}});const errors=[];page.on('pageerror',error=>errors.push(error.message));
 await page.addInitScript(()=>{const NativeAudio=window.Audio;window.reviewPlayers=[];window.Audio=function(...args){const audio=new NativeAudio(...args);window.reviewPlayers.push(audio);return audio;};window.Audio.prototype=NativeAudio.prototype;});
 await page.goto(process.env.TEST_BASE_URL||'http://localhost:3100');
 await page.evaluate(notice=>{const now=Date.now(),day=86400000;const make=(taskId,days,correct,assisted=false)=>({id:`seed-${taskId}`,kind:'listening',taskId,at:new Date(now-days*day).toISOString(),correct,assisted});localStorage.setItem('english-skills-v1',JSON.stringify([make('after-school',5,true),make('borrow-book',3,true,true),make(notice.questions[0].id,2,false),make('unknown-old-listening',10,false)]));},notice);
 await page.reload();await page.getByRole('button',{name:'能力训练',exact:true}).click();await page.getByLabel('听记到期巩固',{exact:true}).getByText('到期巩固 2 项，通知按整段复习。',{exact:true}).waitFor();
 const before=await page.evaluate(()=>localStorage.getItem('english-skills-v1'));await page.locator('.cards article').filter({has:page.getByRole('heading',{name:'听记关键信息',exact:true})}).getByRole('button',{name:'开始训练',exact:true}).click();assert.equal(await page.evaluate(()=>localStorage.getItem('english-skills-v1')),before);
 await page.getByText('I ____ a book about animals.',{exact:true}).waitFor();await page.getByLabel('听记安排',{exact:true}).getByText('上次这项还需巩固，隔一段时间再独立听一遍。通知会整段重听。',{exact:true}).waitFor();
 await page.locator('#listening-answer').fill('borrow');assert.equal(await page.getByRole('button',{name:'检查听记',exact:true}).isDisabled(),true);await page.getByRole('button',{name:'播放句子',exact:true}).click();await page.waitForFunction(()=>window.reviewPlayers[0]?.ended===true);await page.getByRole('button',{name:'检查听记',exact:true}).click();await page.getByRole('heading',{name:'关键词记对了',exact:true}).waitFor();
 await page.getByRole('button',{name:'再练一次',exact:true}).click();await page.getByRole('heading',{name:notice.title,exact:true}).waitFor();assert.equal(await page.locator('.notice-listening input').count(),3);
 for(const question of notice.questions)await page.getByLabel(question.template,{exact:true}).fill(question.modelAnswer);await page.getByRole('button',{name:'播放通知',exact:true}).click();await page.waitForFunction(()=>window.reviewPlayers[1]?.ended===true,null,{timeout:60000});await page.getByRole('button',{name:'提交三条听记',exact:true}).click();await page.getByRole('heading',{name:'已记录 3 / 3 条正确信息',exact:true}).waitFor();
 const records=await page.evaluate(()=>JSON.parse(localStorage.getItem('english-skills-v1')));assert.equal(records.length,8);assert.ok(records.slice(-4).every(record=>record.correct&&!record.assisted));
 await page.getByRole('button',{name:'继续下一项听记',exact:true}).click();await page.getByText('We ____ paper and water.',{exact:true}).waitFor();await page.getByLabel('听记安排',{exact:true}).getByText('继续一个新的听记小目标。',{exact:true}).waitFor();
 await page.getByRole('button',{name:'回到能力训练',exact:true}).click();await page.getByLabel('听记到期巩固',{exact:true}).getByText('到期巩固 0 项，通知按整段复习。',{exact:true}).waitFor();await page.getByLabel('听记练习目标',{exact:true}).getByText('已练 5 / 16 项 · 最近未看帮助答对 5 项',{exact:true}).waitFor();
 assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);assert.deepEqual(errors,[]);
 console.log('Listening review passed: due assisted short task then due notice, actual ended required twice, whole notice with all 3 answers, independent evidence clears due items, unknown ID ignored, then unseen task, read-only recommendation and 320px.');
}finally{await browser.close();}
