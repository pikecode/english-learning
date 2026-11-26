import assert from'node:assert/strict';
export async function checkNoticeTimeCourse(load){
 const {noticeTimeCourse:unit,noticeTimeMaterial,noticeTimeProgress}=await load('notice-time-course'),{dailyPlan}=await load('daily-plan');const now=Date.parse('2026-11-24T02:00:00Z');
 const guided=noticeTimeMaterial('guided'),check=noticeTimeMaterial('check');assert.notEqual(guided.notice.id,check.notice.id);assert.notEqual(guided.question.modelAnswer,check.question.modelAnswer);assert.ok(guided.question.evidence.includes('not'));assert.ok(check.question.evidence.includes('not'));assert.equal(guided.question.id,unit.guidedTaskId);assert.equal(check.question.id,unit.checkTaskId);
 const event=(stage,extra={})=>({id:stage,kind:'listening',roundId:`${unit.id}:${stage}:example`,taskId:stage==='check'?unit.checkTaskId:unit.guidedTaskId,correct:true,assisted:stage==='guided',at:new Date(now).toISOString(),text:'test',...extra});
 assert.equal(noticeTimeProgress([event('guided')],now).resume,true);assert.equal(noticeTimeProgress([event('guided')],now).nextReviewAt,null);
 assert.equal(noticeTimeProgress([event('guided'),event('check')],now).resume,false,'Equal timestamps do not invent ordering');
 assert.equal(noticeTimeProgress([event('guided',{at:new Date(now-1000).toISOString()}),event('check')],now).resume,false);
 assert.equal(noticeTimeProgress([event('check')],now).nextReviewAt,now+86400000);
 const resumePlan=dailyPlan({getItem:key=>key==='english-skills-v1'?JSON.stringify([event('guided')]):null},now,20,{version:1,focus:'notice-time',lessonId:null});assert.equal(resumePlan.tasks[0].resumeCourse,true);assert.equal(resumePlan.tasks[0].done,false);
 assert.equal(noticeTimeProgress([],now).check,null);assert.equal(noticeTimeProgress([event('guided')],now).today,false);
 const saved=event('check');assert.equal(noticeTimeProgress([saved],now).today,true);assert.equal(noticeTimeProgress([saved],now+86400000-1).due,false);assert.equal(noticeTimeProgress([saved],now+86400000).due,true);assert.equal(noticeTimeProgress([saved],now-1).check,null);
 assert.equal(noticeTimeProgress([event('check',{roundId:undefined})],now).check,null);assert.equal(noticeTimeProgress([event('check',{taskId:unit.guidedTaskId})],now).check,null);
 const weaker=event('check',{id:'weak',correct:false,assisted:true});assert.equal(noticeTimeProgress([saved,weaker],now).check.correct,false);assert.equal(noticeTimeProgress([weaker,saved],now).check.correct,false);
 for(const assisted of[true,false]){const current=event('check',{assisted,correct:false});assert.equal(noticeTimeProgress([current],now).today,true);assert.equal(noticeTimeProgress([current],now).check.correct,false);}
 const storage={getItem:key=>key==='english-skills-v1'?JSON.stringify([saved]):null},route={version:1,focus:'notice-time',lessonId:null};assert.equal(dailyPlan(storage,now,20,route).tasks[0].done,true);assert.equal(dailyPlan(storage,now+86400000,20,route).tasks[0].done,false);assert.equal(dailyPlan(storage,now+86400000,20,route).tasks[0].due,true);
 const yesterday={...saved,at:new Date(now-11*3600000).toISOString()};const waiting={getItem:key=>key==='english-skills-v1'?JSON.stringify([yesterday]):null};assert.equal(dailyPlan(waiting,now,20,route).tasks[0].available,false,'Do not require early repeat after midnight');
 console.log('通知时间能力课规则通过：同目标不同材料、阶段绑定、帮助/错误不冒充掌握、旧记录/未来排除、并列保守、24小时边界与今日安排。');
}
