import assert from 'node:assert/strict';import fs from 'node:fs';import {chromium,webkit} from 'playwright';
const base=process.env.TEST_BASE_URL||'http://localhost:3100',lesson=JSON.parse(fs.readFileSync('src/modules/learning/grammar-lessons.json','utf8')).find(x=>x.id==='date-expressions'),results=[];
for(const engine of [chromium,webkit]){const browser=await engine.launch(engine===chromium?{channel:process.env.PLAYWRIGHT_CHANNEL||'chrome'}:{});try{
 const page=await browser.newPage({viewport:{width:320,height:740}});await page.goto(base);
 async function open(){await page.getByRole('button',{name:'我的进步',exact:true}).click();await page.getByLabel('查找知识点',{exact:true}).fill(lesson.title);await page.locator('.map article').filter({has:page.getByRole('heading',{name:lesson.title,exact:true})}).getByRole('button').click();}
 await open();
 for(const [i,q]of lesson.practice.entries()){
  await page.getByLabel(q.choices[q.answer],{exact:true}).check();
  if(i===1)await page.evaluate(()=>{window.receiptSet=Storage.prototype.setItem;Storage.prototype.setItem=function(key,value){if(key==='english-learning-v1')throw new DOMException('quota','QuotaExceededError');return window.receiptSet.call(this,key,value);};});
  await page.getByRole('button',{name:'确认答案',exact:true}).click();
  if(i===1){await page.getByText('本次专项记录尚未保存，请重试；当前选择仍保留。',{exact:true}).waitFor();assert.equal(await page.getByLabel('本组成长记录',{exact:true}).count(),0);await page.evaluate(()=>{Storage.prototype.setItem=window.receiptSet;});await page.getByRole('button',{name:'确认答案',exact:true}).click();}
  await page.getByRole('button',{name:i===0?'继续下一题':'查看学习结果',exact:true}).click();
 }
 const receipt=page.getByLabel('本组成长记录',{exact:true});await receipt.locator('strong').getByText('3',{exact:true}).waitFor();await page.getByRole('button',{name:'回到学习地图',exact:true}).click();await open();
 for(const[i,q]of lesson.review.slice(0,2).entries()){await page.getByLabel(q.choices[q.answer],{exact:true}).check();await page.getByRole('button',{name:'确认答案',exact:true}).click();await page.getByRole('button',{name:i===0?'继续下一题':'查看学习结果',exact:true}).click();}
 await receipt.locator('strong').getByText('3',{exact:true}).waitFor();assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);results.push({engine:engine.name(),savedGroupReceipt:true,failedSaveNoPoints:true,sameDayRepeatCapThree:true,mobile320:true});
 await page.screenshot({path:`tmp/browser/grammar-growth-receipt-${engine.name()}-320.png`,fullPage:true});
}finally{await browser.close();}}
fs.writeFileSync('tmp/browser/grammar-growth-receipt-result.json',JSON.stringify({at:new Date().toISOString(),base,results},null,2));console.log('专项成长回执通过：Chrome/WebKit完成组后显示累计点数、保存失败无回执、同日重复仍3点及320px。');
