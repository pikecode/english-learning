import assert from 'node:assert/strict';
import {chromium} from 'playwright';
const browser=await chromium.launch({channel:process.env.PLAYWRIGHT_CHANNEL || 'chrome'});
try {
 const page=await browser.newPage({viewport:{width:390,height:844}});
 await page.goto(process.env.TEST_BASE_URL || 'http://localhost:3100');
 await page.evaluate(()=>{
  const at=new Date().toISOString();
  localStorage.setItem('english-vocabulary-v1',JSON.stringify({have:{status:'self-known',at},i:{status:'checked',at},bread:{status:'checked',at},and:{status:'checked',at},milk:{status:'checked',at}}));
  localStorage.setItem('english-passage-cursor',JSON.stringify({passageId:'breakfast-at-home',sentenceIndex:1,stage:-1,revealed:false,firstWord:false,wordIndex:1,introducedWords:[]}));
 });
 await page.reload();
 await page.getByRole('button',{name:'接着上次学',exact:true}).click();
 await page.getByRole('heading',{name:'have',exact:true}).waitFor();
 await page.getByRole('button',{name:'认识，检查一下',exact:true}).click();
 await page.getByRole('button',{name:'吃、喝（这里表示吃面包、喝牛奶）',exact:true}).click();
 await page.getByRole('button',{name:'我读完了，试着回忆',exact:true}).waitFor();
 assert.equal(await page.evaluate(()=>JSON.parse(localStorage.getItem('english-vocabulary-v1')).have.status),'checked');
 assert.ok(await page.evaluate(()=>JSON.parse(localStorage.getItem('english-passage-cursor')).introducedWords.includes('have')));
 await page.getByRole('button',{name:'结束本次学习',exact:true}).click();
 console.log('短文语境通过：早餐have显示吃喝释义，检查含正确语境选项，提交后继续且保留证据。');
} finally {await browser.close();}
