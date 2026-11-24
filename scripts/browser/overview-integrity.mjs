import assert from 'node:assert/strict';
import {chromium} from 'playwright';
const browser=await chromium.launch({channel:process.env.PLAYWRIGHT_CHANNEL||'chrome'});
try{
 const context=await browser.newContext({viewport:{width:320,height:740}});
 const page=await context.newPage(),host=await context.newPage();
 await Promise.all([page,host].map(item=>item.goto(process.env.TEST_BASE_URL||'http://localhost:3100')));
 await page.getByRole('button',{name:'我的进步',exact:true}).click();await page.getByRole('heading',{name:'我的学习足迹',exact:true}).waitFor();
 for(const key of ['english-wordbank-v1','english-vocabulary-v1','english-passages-v1','english-skills-v1']){
  await host.evaluate(key=>localStorage.setItem(key,'{broken'),key);
  await page.getByRole('alert').filter({hasText:'学习足迹暂时无法读取'}).waitFor();assert.equal(await page.getByRole('heading',{name:'我的学习足迹',exact:true}).count(),0);assert.equal(await page.evaluate(key=>localStorage.getItem(key),key),'{broken');
  await host.evaluate(key=>localStorage.removeItem(key),key);await page.getByRole('heading',{name:'我的学习足迹',exact:true}).waitFor();await page.getByRole('alert').filter({hasText:'学习足迹暂时无法读取'}).waitFor({state:'hidden'});
 }
 await page.evaluate(()=>{localStorage.setItem('english-skills-v1','{broken');window.dispatchEvent(new Event('english-learning-change'));});await page.getByRole('alert').filter({hasText:'学习足迹暂时无法读取'}).waitFor();
 await page.evaluate(()=>{const record={id:'identical-legacy-event',kind:'reading',taskId:'basketball-place',at:new Date().toISOString(),correct:true,assisted:true};localStorage.setItem('english-skills-v1',JSON.stringify([record,record]));window.dispatchEvent(new Event('english-learning-change'));});
 await page.getByRole('heading',{name:'我的学习足迹',exact:true}).waitFor();const panel=page.locator('.goal-panel').filter({has:page.getByRole('heading',{name:'我的学习足迹',exact:true})});await panel.locator('.metrics > div').filter({hasText:'综合训练记录'}).getByText('1',{exact:true}).waitFor();assert.equal(await panel.locator('.unified-history li').count(),1);await panel.locator('.unified-history').getByText(/^本次答对 · 使用帮助 · /).waitFor();assert.equal(await page.evaluate(()=>JSON.parse(localStorage.getItem('english-skills-v1')).length),2,'展示去重不能改写原始旧记录');
 assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
 console.log('统一足迹通过：四来源损坏不冒充零、原文保留、第二页修复自动恢复、同页事件重读、相同旧事件去重且不改原文、本次答对与辅助标记、320px。');
}finally{await browser.close();}
