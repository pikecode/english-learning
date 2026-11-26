import assert from 'node:assert/strict';
import fs from 'node:fs';
import crypto from 'node:crypto';
import net from 'node:net';
import {spawn} from 'node:child_process';
import {chromium} from 'playwright';

const courseMode=process.env.LEARNING_TEST_COURSE_DEFAULT==='1';
const buildId=fs.readFileSync('.next/BUILD_ID','utf8').trim();
assert.ok(buildId,'Run npm run build before measuring production performance');
fs.mkdirSync('tmp/performance',{recursive:true});
const listener=net.createServer();await new Promise(resolve=>listener.listen(0,'127.0.0.1',resolve));
const port=listener.address().port;await new Promise(resolve=>listener.close(resolve));
const output=fs.openSync('tmp/performance/server.log','w');
const server=spawn(process.execPath,['node_modules/next/dist/bin/next','start','--hostname','127.0.0.1','--port',String(port)],{stdio:['ignore',output,output]});
const base=`http://127.0.0.1:${port}`;let browser;
const report={status:'running',buildId,measuredAt:new Date().toISOString(),budget:{transferBytes:512*1024,decodedBytes:2*1024*1024},runs:[]};
try {
 for(let attempt=0;;attempt++){
  if(server.exitCode!==null)throw Error('Temporary production server exited; inspect tmp/performance/server.log');
  try{const response=await fetch(base);if(response.ok)break;}catch{}
  assert.ok(attempt<100,'Temporary production server did not start');
  await new Promise(resolve=>setTimeout(resolve,100));
 }
 browser=await chromium.launch({channel:process.env.PLAYWRIGHT_CHANNEL||'chrome'});
 for(const {limited,width} of [{limited:false,width:390},{limited:true,width:390},{limited:true,width:320}]){
  const context=await browser.newContext({viewport:{width,height:844}}),page=await context.newPage();
  const errors=[];let writes=0;
  page.on('pageerror',error=>errors.push(error.message));
  page.on('request',request=>{if(request.method()!=='GET'&&new URL(request.url()).pathname.startsWith('/api/'))writes++;});
  await page.addInitScript(()=>{
   window.mobilePerf={lcp:0,cls:0,shifts:[]};
   let sessionStart=0,lastShift=0,sessionScore=0;
   new PerformanceObserver(list=>{for(const entry of list.getEntries())window.mobilePerf.lcp=entry.startTime;}).observe({type:'largest-contentful-paint',buffered:true});
   new PerformanceObserver(list=>{for(const entry of list.getEntries())if(!entry.hadRecentInput){if(entry.startTime-lastShift<1000&&entry.startTime-sessionStart<5000)sessionScore+=entry.value;else{sessionStart=entry.startTime;sessionScore=entry.value;}lastShift=entry.startTime;window.mobilePerf.cls=Math.max(window.mobilePerf.cls,sessionScore);window.mobilePerf.shifts.push({at:entry.startTime,value:entry.value,sources:entry.sources.map(source=>({tag:source.node?.tagName,className:source.node?.className,previous:source.previousRect.toJSON(),current:source.currentRect.toJSON()}))});}}).observe({type:'layout-shift',buffered:true});
  });
  const cdp=await context.newCDPSession(page);await cdp.send('Network.enable');await cdp.send('Network.setCacheDisabled',{cacheDisabled:true});
  if(limited){await cdp.send('Network.emulateNetworkConditions',{offline:false,latency:150,downloadThroughput:1600000/8,uploadThroughput:750000/8});await cdp.send('Emulation.setCPUThrottlingRate',{rate:4});}
  await page.goto(base);
  if(!courseMode)await page.locator('.original-plan > summary').click();
  const primary=courseMode?page.getByRole('region',{name:'校园挑战入口',exact:true}).getByRole('button',{name:'进入校园挑战',exact:true}):page.getByRole('region',{name:'每日安排',exact:true}).getByRole('button',{name:'开始学习',exact:true});await primary.waitFor();
  const readyMs=await page.evaluate(()=>Math.round(performance.now()));
  await page.waitForLoadState('networkidle');
  const initial=await page.evaluate(()=>{
   const resources=performance.getEntriesByType('resource');
   return {...window.mobilePerf,resources:resources.filter(entry=>entry.name.includes('/_next/')&&/\.(js|css)(\?|$)/.test(entry.name)).map(entry=>({file:new URL(entry.name).pathname,transfer:entry.transferSize,decoded:entry.decodedBodySize})),audioRequests:resources.filter(entry=>new URL(entry.name).pathname.startsWith('/audio/')).length};
  });
  const start=await page.evaluate(()=>performance.now());await primary.click();if(courseMode)await page.getByRole('region',{name:'通知时间能力课',exact:true}).getByRole('button',{name:/一起练 · 有提示/}).waitFor();else await page.locator('#daily-words').getByRole('button',{name:'读一遍，继续',exact:true}).waitFor();
  const wordEntryMs=Math.round(await page.evaluate(()=>performance.now())-start);
  assert.equal(await page.evaluate(key=>localStorage.getItem(key),courseMode?'english-skills-v1':'english-wordbank-v1'),null,'Opening learning must not write learning evidence');
  assert.equal(initial.audioRequests,0,'Homepage must not fetch audio before the student starts');
  assert.equal(writes,0);assert.deepEqual(errors,[]);
  const totals=initial.resources.reduce((sum,entry)=>({transfer:sum.transfer+entry.transfer,decoded:sum.decoded+entry.decoded}),{transfer:0,decoded:0});
  const run={entryType:courseMode?"capability-course":"word-round",learningEntryMs:wordEntryMs,scenario:limited?`limited-mobile-${width}`:'local-unrestricted',viewport:{width,height:844},parameters:limited?{downloadBits:1600000,uploadBits:750000,latencyMs:150,cpuSlowdown:4}:null,readyMs,...initial,entryType:courseMode?"capability-course":"word-round",learningEntryMs:wordEntryMs,totals,withinResourceBudget:totals.transfer<=report.budget.transferBytes&&totals.decoded<=report.budget.decodedBytes};
  report.runs.push(run);console.log(JSON.stringify({scenario:run.scenario,readyMs:run.readyMs,entryType:courseMode?"capability-course":"word-round",learningEntryMs:wordEntryMs,totals,withinResourceBudget:run.withinResourceBudget}));
  await context.close();
 }
 report.status='measured-not-a-real-device-claim';
}catch(error){report.status='failed';report.error=error.message;throw error;}finally{
 await browser?.close();
 server.kill('SIGTERM');if(server.exitCode===null&&server.signalCode===null)await new Promise(resolve=>server.once('exit',resolve));fs.closeSync(output);
 report.sourceHash=crypto.createHash('sha256').update(fs.readFileSync('src/app/page.tsx')).digest('hex');
 report.sourceHashes=Object.fromEntries(['src/app/page.tsx','src/app/globals.css','src/components/daily-plan.tsx','src/components/word-bank-learning.tsx','scripts/check-performance.mjs','src/components/notice-time-course.tsx','src/modules/learning/notice-time-course.ts'].map(file=>[file,crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex')]));
 fs.writeFileSync('tmp/performance/latest.json',JSON.stringify(report,null,2));
}
