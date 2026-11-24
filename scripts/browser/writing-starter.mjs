import assert from 'node:assert/strict';
import {chromium} from 'playwright';
const browser=await chromium.launch({channel:process.env.PLAYWRIGHT_CHANNEL||'chrome'});
try{
 const page=await browser.newPage({viewport:{width:320,height:740}});
 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.goto(process.env.TEST_BASE_URL||'http://localhost:3100');
 async function enter(){await page.getByRole('button',{name:'能力训练',exact:true}).click();await page.locator('.cards article').filter({has:page.getByRole('heading',{name:'英文消息写作',exact:true})}).getByRole('button',{name:'开始训练',exact:true}).click();}
 await enter();
 const help=page.getByText('需要帮助，看看句子支架',{exact:true});const rect=await help.boundingBox();assert.ok(rect&&rect.y+rect.height<=740,'第一屏能找到写作帮助');
 await page.getByLabel('我的英文消息',{exact:true}).fill('Hi Alex,');await help.click();
 await page.getByLabel('第 1 句，第 1 处英文短语',{exact:true}).fill('the reading club');await page.getByLabel('第 1 句预览',{exact:true}).getByText('I recommend the reading club.',{exact:true}).waitFor();
 await page.getByRole('button',{name:'加入第 1 句',exact:true}).click();assert.equal(await page.getByLabel('我的英文消息',{exact:true}).inputValue(),'Hi Alex,\nI recommend the reading club.');assert.equal(await page.getByRole('button',{name:'加入第 1 句',exact:true}).isDisabled(),true);
 await page.getByLabel('第 2 句，第 1 处英文短语',{exact:true}).fill('Friday');assert.equal(await page.getByRole('button',{name:'加入第 2 句',exact:true}).isDisabled(),true);
 await page.getByLabel('第 2 句，第 2 处英文短语',{exact:true}).fill('15:00');assert.equal(await page.getByRole('button',{name:'加入第 2 句',exact:true}).isDisabled(),false);
 await page.getByLabel('第 2 句，第 2 处英文短语',{exact:true}).fill('3 p.m. in the library');await page.getByRole('button',{name:'加入第 2 句',exact:true}).click();
 assert.match(await page.getByLabel('我的英文消息',{exact:true}).inputValue(),/\nIt is on Friday at 3 p\.m\. in the library\.$/);
 assert.equal(await page.locator('.workspace input[type=checkbox]:checked').count(),0);assert.equal(await page.evaluate(()=>localStorage.getItem('english-skills-v1')),null);
 await help.click();await page.getByRole('button',{name:'保存这一版',exact:true}).click();await page.getByRole('heading',{name:'这一版留下来了',exact:true}).waitFor();
 let records=await page.evaluate(()=>JSON.parse(localStorage.getItem('english-skills-v1')));assert.equal(records.length,1);assert.equal(records[0].assisted,true);assert.deepEqual(records[0].contentChecklist,[false,false,false]);assert.equal(records[0].correct,null);
 await page.getByRole('button',{name:'回到能力训练',exact:true}).click();await enter();await page.getByRole('heading',{name:'分享健康生活建议',exact:true}).waitFor();await page.getByText('需要帮助，看看句子支架',{exact:true}).click();
 assert.equal(await page.getByLabel('第 1 句，第 1 处英文短语',{exact:true}).inputValue(),'');await page.getByLabel('第 1 句，第 1 处英文短语',{exact:true}).fill('you are feeling tired');await page.getByRole('button',{name:'加入第 1 句',exact:true}).click();assert.equal(await page.getByLabel('我的英文消息',{exact:true}).inputValue(),'I am sorry to hear you are feeling tired.');
 await page.getByRole('button',{name:'保存这一版',exact:true}).click();await page.getByRole('heading',{name:'这一版留下来了',exact:true}).waitFor();await page.getByRole('button',{name:'回到能力训练',exact:true}).click();await enter();await page.getByRole('heading',{name:'邀请朋友参观博物馆',exact:true}).waitFor();await page.getByText('需要帮助，看看句子支架',{exact:true}).click();
 await page.getByLabel('第 1 句，第 1 处英文短语',{exact:true}).fill('参观博物馆');await page.getByText('请用英文短语、日期或时间填写这一处。',{exact:true}).waitFor();assert.equal(await page.getByRole('button',{name:'加入第 1 句',exact:true}).isDisabled(),true);await page.getByLabel('第 1 句，第 1 处英文短语',{exact:true}).fill('visit the museum');await page.getByRole('button',{name:'加入第 1 句',exact:true}).click();assert.equal(await page.getByLabel('我的英文消息',{exact:true}).inputValue(),'Would you like to visit the museum?');
 await page.getByRole('button',{name:'保存这一版',exact:true}).click();await page.getByRole('heading',{name:'这一版留下来了',exact:true}).waitFor();records=await page.evaluate(()=>JSON.parse(localStorage.getItem('english-skills-v1')));assert.equal(records.length,3);assert.ok(records.every(r=>r.assisted&&r.correct===null));
 assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);assert.deepEqual(errors,[]);
 console.log('逐句起草通过：首屏帮助、多个空填齐、句子预览、保留原稿与真实换行、加入后防重、无自动勾选/保存、关闭仍记辅助、三个任务重置与标点、320px。');
}finally{await browser.close();}
