import assert from 'node:assert/strict';
import {chromium} from 'playwright';
const browser=await chromium.launch({channel:process.env.PLAYWRIGHT_CHANNEL || 'chrome'});
try{
 const page=await browser.newPage({viewport:{width:320,height:740}});
 await page.addInitScript(()=>{const NativeAudio=window.Audio;window.saveTestAudio=[];window.Audio=function(...args){const audio=new NativeAudio(...args);window.saveTestAudio.push(audio);return audio;};window.Audio.prototype=NativeAudio.prototype;});
 await page.goto(process.env.TEST_BASE_URL || 'http://localhost:3100');
 await page.evaluate(()=>{localStorage.setItem('english-passages-v1',JSON.stringify({version:1,progress:{}}));localStorage.setItem('english-passage-cursor',JSON.stringify({passageId:'whose-bags',sentenceIndex:0,stage:0,revealed:false,firstWord:false}));});
 await page.reload();
 async function fail(){await page.evaluate(()=>{window.saveTestSet=Storage.prototype.setItem;Storage.prototype.setItem=function(key,value){if(key==='english-passages-v1')throw new DOMException('quota','QuotaExceededError');return window.saveTestSet.call(this,key,value);};});}
 async function restore(){await page.evaluate(()=>{Storage.prototype.setItem=window.saveTestSet;});}
 await fail();await page.getByRole('button',{name:'接着上次学',exact:true}).click();
 await page.waitForFunction(()=>window.saveTestAudio.some(audio=>audio.ended),undefined,{timeout:30000});
 await page.getByText('本次进度尚未保存，请重试；仍停留在当前步骤。',{exact:true}).waitFor();
 assert.deepEqual(await page.evaluate(()=>JSON.parse(localStorage.getItem('english-passages-v1')).progress),{});
 const plays=await page.evaluate(()=>window.saveTestAudio.length);
 await restore();await page.getByRole('button',{name:'我已看懂，开始跟读',exact:true}).click();
 await page.getByRole('button',{name:'我读完了，试着回忆',exact:true}).waitFor();
 assert.equal(await page.evaluate(()=>window.saveTestAudio.length),plays,'重试保存不必重复播放');
 assert.deepEqual(await page.evaluate(()=>JSON.parse(localStorage.getItem('english-passages-v1')).progress['whose-bags'].listened),[0]);
 await fail();await page.getByRole('button',{name:'我读完了，试着回忆',exact:true}).click();
 await page.getByText('本次进度尚未保存，请重试；仍停留在当前步骤。',{exact:true}).waitFor();
 assert.deepEqual(await page.evaluate(()=>JSON.parse(localStorage.getItem('english-passages-v1')).progress['whose-bags'].followed),[]);
 await restore();await page.getByRole('button',{name:'我读完了，试着回忆',exact:true}).click();
 await page.getByRole('button',{name:'我说完了，试着背诵',exact:true}).waitFor();
 assert.deepEqual(await page.evaluate(()=>JSON.parse(localStorage.getItem('english-passages-v1')).progress['whose-bags'].followed),[0]);
 assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
 console.log('听读保存恢复通过：真实播放结束但保存失败不前进、原按钮重试不重播、听过与跟读记录成功后才继续、320px布局。');
}finally{await browser.close();}
