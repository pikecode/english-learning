import assert from 'node:assert/strict';
export async function checkQuestionClock(load){
 const {QuestionPageClock,timelineForegroundTime,questionTimeLimit}=await load('question-page-clock');
 const clock=new QuestionPageClock(true,80,true);clock.pause(100);clock.pause(200);assert.equal(clock.read(300),20);clock.resume(500);assert.equal(clock.finish(560),80);assert.equal(clock.read(700),80);clock.resume(900);clock.resume(980);assert.equal(clock.finish(1000),180);clock.resume(2000);assert.equal(clock.finish(4000000),questionTimeLimit);
 const unknown=new QuestionPageClock(false,0,true);unknown.pause(1000);unknown.resume(2000);assert.equal(unknown.finish(3000),null);
 for(const invalid of [NaN,Infinity,-1])assert.equal(new QuestionPageClock(true,invalid,true).finish(1000),null);
 const backward=new QuestionPageClock(true,100,true);assert.equal(backward.finish(99),null);backward.resume(200);assert.equal(backward.finish(300),null);
 assert.equal(new QuestionPageClock(true,0,true).finish(0),0);
 const entries=[{name:'hidden',startTime:0},{name:'visible',startTime:100},{name:'hidden',startTime:200},{name:'visible',startTime:350}];assert.equal(timelineForegroundTime(entries,500),250);
 assert.equal(timelineForegroundTime([],500),null);
 for(const list of [[{name:'visible',startTime:600}],[{name:'other',startTime:0}],[{name:'visible',startTime:-1}],[{name:'visible',startTime:NaN}],[{name:'visible',startTime:100},{name:'hidden',startTime:50}]])assert.equal(timelineForegroundTime(list,500),null);
 const fallback=new QuestionPageClock(true,0,true);fallback.pause(1200);fallback.resume(9200);assert.equal(fallback.read(10000),2000);assert.equal(timelineForegroundTime([{name:'visible',startTime:0},{name:'hidden',startTime:1200},{name:'visible',startTime:9200}],10000),2000);
 console.log('逐题用时规则通过：前台区间、后台/反馈暂停、重复事件、未知恢复、非单调失效、一小时上限及时间线与事件回退一致。');
}
