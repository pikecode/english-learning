import assert from 'node:assert/strict';
import fs from 'node:fs';
import {chromium,webkit,devices} from 'playwright';
const {texts}=JSON.parse(fs.readFileSync('src/modules/learning/reading-text-content.json','utf8'));
const text=texts.find(text=>text.id==='park-route-visit');
const useWebKit=process.env.READING_MAP_ENGINE==='webkit';
const browser=await (useWebKit?webkit.launch({headless:true}):chromium.launch({channel:process.env.PLAYWRIGHT_CHANNEL||'chrome'}));
try{
 const page=await browser.newPage({...useWebKit?devices['iPhone 13']:{},viewport:{width:320,height:740}});
 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 const base=process.env.TEST_BASE_URL||'http://localhost:3100';await page.goto(base);
 const prior=['basketball-place','basketball-signup','reading-bring','thursday-activity',...texts.filter(item=>item.id!==text.id).flatMap(item=>item.questions.map(question=>question.id))];
 await page.evaluate(ids=>localStorage.setItem('english-skills-v1',JSON.stringify(ids.map((taskId,index)=>({id:`map-seed-${index}`,kind:'reading',taskId,at:new Date(Date.now()-10000+index).toISOString(),correct:true,assisted:false})))),prior);
 await page.reload();await page.getByRole('button',{name:'能力训练',exact:true}).click();
 await page.locator('.cards article').filter({has:page.getByRole('heading',{name:'图表与短文阅读',exact:true})}).getByRole('button',{name:'开始训练',exact:true}).click();
 await page.getByRole('heading',{name:text.title,exact:true}).waitFor();
 await page.getByRole('img',{name:'Park walking routes',exact:true}).waitFor();assert.equal(await page.locator('.reading-route-map svg line').count(),4);assert.equal(await page.locator('.reading-route-map svg .route-place').count(),4);
 const table=page.getByRole('table',{name:'Opening times',exact:true});await table.getByRole('rowheader',{name:'Museum',exact:true}).waitFor();await table.getByRole('cell',{name:'15:30',exact:true}).waitFor();
 await page.evaluate(()=>document.fonts.ready);
 assert.ok(await page.locator('.reading-route-map svg').evaluate(svg=>[...svg.querySelectorAll('text')].every(text=>{const box=text.getBBox();return box.x>=0&&box.x+box.width<=280&&box.y>=0&&box.y+box.height<=220;})),'SVG labels must stay within the viewBox');
 assert.equal(await page.getByText(text.titleTranslation,{exact:true}).isVisible(),false);
 await page.getByText('Read the map and table as text',{exact:true}).click();for(const sentence of text.sentences)await page.locator('.reading-map-text').getByText(sentence.en,{exact:true}).waitFor();await page.getByText('Read the map and table as text',{exact:true}).click();
 fs.mkdirSync('tmp/browser',{recursive:true});await page.screenshot({path:`tmp/browser/reading-map-${useWebKit?'webkit':'chrome'}-320.png`,fullPage:true});
 async function submit(index,choice=text.questions[index].answer){const question=text.questions[index];await page.getByRole('group',{name:question.question,exact:true}).waitFor();await page.getByRole('radio',{name:question.choices[choice],exact:true}).check();await page.getByRole('button',{name:'检查阅读',exact:true}).click();await page.getByRole('heading',{name:choice===question.answer?question.success:'回到原文，再核对一下依据',exact:true}).waitFor();for(const index of question.evidence)await page.locator('.reading-evidence').getByText(text.sentences[index].en,{exact:true}).waitFor();}
 await submit(0);let records=await page.evaluate(()=>JSON.parse(localStorage.getItem('english-skills-v1')));assert.equal(records.at(-1).assisted,false,'English equivalent text is part of the material, not extra language help');
 await page.getByRole('button',{name:'继续下一题',exact:true}).click();await submit(1,0);await page.getByRole('button',{name:'再练这一题',exact:true}).click();await submit(1);records=await page.evaluate(()=>JSON.parse(localStorage.getItem('english-skills-v1')));assert.equal(records.at(-1).assisted,true);
 await page.getByRole('button',{name:'继续下一题',exact:true}).click();await page.getByText('看不懂，查看词义帮助',{exact:true}).click();await page.getByText(text.titleTranslation,{exact:true}).waitFor();await page.getByText('看不懂，查看词义帮助',{exact:true}).click();await submit(2);
 records=await page.evaluate(()=>JSON.parse(localStorage.getItem('english-skills-v1')));assert.equal(records.length,prior.length+4);assert.equal(records.at(-1).assisted,true);assert.equal(new Set(records.map(r=>r.id)).size,records.length);
 assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
 await page.getByRole('button',{name:'回到能力训练',exact:true}).click();const total=prior.length+3;await page.getByLabel('阅读训练目标',{exact:true}).getByText(`已练 ${total} / ${total} 题 · 最近未看帮助答对 ${prior.length+1} 题 · 到期巩固 0 题`,{exact:true}).waitFor();
 await page.reload();await page.getByRole('button',{name:'能力训练',exact:true}).click();await page.getByLabel('阅读训练目标',{exact:true}).getByText(`已练 ${total} / ${total} 题 · 最近未看帮助答对 ${prior.length+1} 题 · 到期巩固 0 题`,{exact:true}).waitFor();
 const current=await(await page.request.get(`${base}/api/learning-backup`)).json();const saved=await page.request.put(`${base}/api/learning-backup`,{headers:{Origin:new URL(base).origin},data:{revision:current.revision,expectedScope:current.scope,data:{'english-skills-v1':JSON.stringify(records)}}});assert.ok(saved.ok(),await saved.text());const restored=await(await page.request.get(`${base}/api/learning-backup`)).json();assert.deepEqual(JSON.parse(restored.data['english-skills-v1']),records);assert.deepEqual(errors,[]);
 console.log(`${useWebKit?'WebKit':'Chrome'} map reading passed: 4 routes and opening table, labels within viewBox, equivalent text without help inflation, 3 questions with numbered evidence, closure correction and language help, distinct goals, refresh, backup and 320px.`);
}finally{await browser.close();}
