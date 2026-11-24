import assert from 'node:assert/strict';
import fs from 'node:fs';
import {chromium,webkit,devices} from 'playwright';
const useWebKit=process.env.DAILY_ENGINE==='webkit';const browser=await(useWebKit?webkit.launch({headless:true}):chromium.launch({channel:process.env.PLAYWRIGHT_CHANNEL||'chrome'}));
try {
 const page=await browser.newPage({...useWebKit?devices['iPhone 13']:{},viewport:{width:320,height:740}}),errors=[];page.on('pageerror',error=>errors.push(error.message));
 await page.addInitScript(()=>{window.grammarEntryNow=Date.now();Date.now=()=>window.grammarEntryNow;localStorage.setItem('english-learning-v1',JSON.stringify({version:1,attempts:[],progress:{'be-verbs':{level:1,due:new Date(window.grammarEntryNow+60000).toISOString()}}}));});await page.goto(process.env.TEST_BASE_URL||'http://localhost:3100');
 const plan=page.getByRole('region',{name:'每日安排',exact:true});await plan.getByRole('button',{name:'前往这项练习',exact:true}).waitFor();await page.evaluate(()=>{window.grammarEntryNow+=60001;window.dispatchEvent(new Event('english-learning-change'));});await plan.getByText('下一步：到期复习：am、is 与 are',{exact:true}).waitFor();
 await plan.getByRole('button',{name:'前往这项练习',exact:true}).click();await page.getByRole('group',{name:'My sister ___ at home.',exact:true}).waitFor();await page.waitForFunction(()=>JSON.parse(localStorage.getItem('english-grammar-session-v1')||'null')?.session?.lesson?.id==='be-verbs');let cursor=await page.evaluate(()=>JSON.parse(localStorage.getItem('english-grammar-session-v1')));assert.equal(cursor.session.mode,'review');assert.equal(cursor.session.lesson.id,'be-verbs');
 await page.getByRole('button',{name:'返回学习地图',exact:true}).click();await plan.getByText('下一步：到期复习：am、is 与 are',{exact:true}).waitFor();
 // A later record arrives after the card was rendered, without a change event.
 await page.evaluate(()=>{localStorage.setItem('english-learning-v1',JSON.stringify({version:1,attempts:[],progress:{'be-verbs':{level:1,due:new Date(Date.now()+86400000).toISOString()},'since-for':{level:1,due:new Date(Date.now()-1).toISOString()}}}));});
 await plan.getByRole('button',{name:'前往这项练习',exact:true}).click();await page.getByRole('heading',{name:'since 与 for',exact:true}).waitFor();await page.waitForFunction(()=>JSON.parse(localStorage.getItem('english-grammar-session-v1')||'null')?.session?.lesson?.id==='since-for');cursor=await page.evaluate(()=>JSON.parse(localStorage.getItem('english-grammar-session-v1')));assert.equal(cursor.session.mode,'review');assert.equal(cursor.session.lesson.id,'since-for');
 await page.getByRole('button',{name:'返回学习地图',exact:true}).click();await page.getByRole('button',{name:'我的进步',exact:true}).click();await page.getByRole('button',{name:'词汇语法专项练习',exact:true}).click();await page.getByRole('heading',{name:'since 与 for',exact:true}).waitFor();assert.equal(await page.evaluate(()=>JSON.parse(localStorage.getItem('english-learning-v1')).attempts.length),0);assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);assert.deepEqual(errors,[]);
 const chronology=await browser.newPage({...useWebKit?devices['iPhone 13']:{},viewport:{width:320,height:740}}),chronologyErrors=[];chronology.on('pageerror',error=>chronologyErrors.push(error.message));
 const inlineLessons=[...fs.readFileSync('src/modules/learning/content.ts','utf8').matchAll(/^\s+id: "([^"]+)",[\s\S]*?^\s+title: "([^"]+)",/gm)].map(match=>({id:match[1],title:match[2]}));
 const allLessons=[...JSON.parse(fs.readFileSync('src/modules/learning/grammar-lessons.json','utf8')),...inlineLessons];
 assert.ok(allLessons.some(lesson=>lesson.id==='reported-order'));
 const current=Date.now(),diagnostic=(id,offset,correct)=>({id,lessonId:'reported-order',mode:'diagnostic',at:new Date(current+offset).toISOString(),correct,total:1,hinted:false});
 const baseState={version:1,progress:Object.fromEntries(allLessons.filter(lesson=>!['articles','reported-order'].includes(lesson.id)).map(lesson=>[lesson.id,{level:1,due:null}])),attempts:[diagnostic('new-wrong',-1000,0),diagnostic('old-pass',-2000,1)]};
 await chronology.addInitScript(state=>localStorage.setItem('english-learning-v1',JSON.stringify(state)),baseState);
 await chronology.goto(process.env.TEST_BASE_URL||'http://localhost:3100');await chronology.getByRole('button',{name:'我的进步',exact:true}).click();
 await chronology.getByRole('button',{name:'词汇语法专项练习',exact:true}).click();await chronology.getByRole('heading',{name:allLessons.find(lesson=>lesson.id==='reported-order').title,exact:true}).waitFor();
 assert.deepEqual(await chronology.evaluate(()=>JSON.parse(localStorage.getItem('english-learning-v1'))),baseState);
 await chronology.getByRole('button',{name:'返回学习地图',exact:true}).click();await chronology.getByRole('button',{name:'我的进步',exact:true}).click();
 const newerPass={...baseState,attempts:[diagnostic('new-pass',-1000,1),diagnostic('old-wrong',-2000,0)]};
 await chronology.evaluate(state=>localStorage.setItem('english-learning-v1',JSON.stringify(state)),newerPass);
 await chronology.getByRole('button',{name:'词汇语法专项练习',exact:true}).click();await chronology.getByRole('heading',{name:allLessons.find(lesson=>lesson.id==='articles').title,exact:true}).waitFor();
 assert.deepEqual(await chronology.evaluate(()=>JSON.parse(localStorage.getItem('english-learning-v1'))),newerPass);assert.equal(await chronology.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);assert.deepEqual(chronologyErrors,[]);await chronology.close();
 console.log(`${useWebKit?'WebKit':'Chrome'} grammar entry passed: controlled due boundary, latest storage at both entries, diagnostic chronology independent of appended order, original records retained and 320px. Time/progress were seeded.`);
}finally{await browser.close();}
