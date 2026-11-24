import assert from 'node:assert/strict';import fs from 'node:fs';import {chromium,webkit} from 'playwright';
const base=process.env.TEST_BASE_URL||'http://localhost:3100',results=[];
for(const engine of [chromium,webkit]){const browser=await engine.launch(engine===chromium?{channel:process.env.PLAYWRIGHT_CHANNEL||'chrome'}:{});try{
 const page=await browser.newPage({viewport:{width:320,height:740}});await page.goto(base+'/audio-preview');const players=page.locator('audio');assert.equal(await players.count(),6);for(const p of await players.all())assert.equal(await p.getAttribute('preload'),'none');
 const url=await players.nth(1).getAttribute('src');const response=await page.request.get(base+url,{headers:{Range:'bytes=0-127'}});assert.equal(response.status(),206);
 await players.nth(1).evaluate(audio=>audio.play());assert.equal(await players.nth(1).evaluate(audio=>audio.paused),false);await players.nth(3).evaluate(audio=>audio.play());assert.equal(await players.nth(1).evaluate(audio=>audio.paused),true);await players.nth(3).evaluate(audio=>audio.pause());
 assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);await page.screenshot({path:`tmp/browser/voice-preview-${engine.name()}-320.png`,fullPage:true});results.push({engine:engine.name(),sixClips:true,noAutoplayOrPreload:true,range206:true,nativePlayback:true,noOverlappingPlayback:true,mobile320:true});
}finally{await browser.close();}}
fs.writeFileSync('tmp/browser/voice-preview-result.json',JSON.stringify({at:new Date().toISOString(),base,results},null,2));console.log('声音试听通过：Chrome/WebKit六段、按需加载、Range206、原生播放、互斥及320px。');
