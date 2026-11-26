import assert from 'node:assert/strict';
export async function checkLearningRoute(load) {
 const {dailyPlan}=await load('daily-plan'),{learningRoutes,readLearningRoute,learningRouteKey}=await load('learning-route'),{lessons}=await load('content'),{readingTasks,listeningTasks}=await load('skill-content');
 const now=Date.parse('2026-11-24T02:00:00Z'),raw={},store={getItem:key=>raw[key]??null};
 const expected={'notice-time':['notice-time-v1'],balanced:['words','passages','grammar','application'],vocabulary:['words','passages'],grammar:['grammar','application'],listening:['application','passages'],reading:['application','passages'],writing:['grammar','writing']};
 for(const {id:focus}of learningRoutes)for(const budget of[20,30,45]){
  const route={version:1,focus,lessonId:focus==='grammar'?'present-perfect':null},plan=dailyPlan(store,now,budget,route);
  assert.ok(plan.estimatedMinutes<=budget);if(focus!=='balanced')assert.deepEqual(plan.tasks.map(t=>t.id),expected[focus]);
  if(focus==='grammar'){assert.equal(plan.tasks[0].targetLessonId,'present-perfect');assert.equal(plan.tasks[0].destination,'grammar');assert.equal(plan.tasks[0].done,false);}
  if(focus==='writing')assert.equal(plan.tasks[0].destination,'sentences');
  if(['reading','listening'].includes(focus))assert.equal(plan.tasks[0].targetKind,focus);
 }
 assert.deepEqual(raw,{},'Planning is read only');
 assert.equal(readLearningRoute(null).focus,'notice-time');
 for(const bad of['broken','null','{}',JSON.stringify({version:1,focus:'reading',lessonId:'present-perfect'}),JSON.stringify({version:1,focus:'grammar',lessonId:'missing'}),JSON.stringify({version:2,focus:'grammar',lessonId:null})])assert.throws(()=>readLearningRoute(bad));
 assert.notEqual(learningRouteKey('guest'),learningRouteKey('student-a'));assert.notEqual(learningRouteKey('a/b'),learningRouteKey('a%2Fb'));
 raw['english-learning-v1']=JSON.stringify({version:1,progress:{},attempts:[{id:'other-grammar',lessonId:lessons[0].id,mode:'practice',at:new Date(now).toISOString(),correct:1,total:1,hinted:false}]});
 const chosen={version:1,focus:'grammar',lessonId:'present-perfect'};assert.equal(dailyPlan(store,now,20,chosen).tasks[0].done,false,'Another grammar topic cannot finish the selected target');
 raw['english-learning-v1']=JSON.stringify({version:1,progress:{'present-perfect':{level:1,due:new Date(now).toISOString()}},attempts:[]});assert.equal(dailyPlan(store,now,20,chosen).tasks[0].due,true);
 raw['english-skills-v1']=JSON.stringify([{id:'reading-today',kind:'reading',taskId:readingTasks[0].id,at:new Date(now).toISOString(),correct:true,assisted:false}]);
 assert.equal(dailyPlan(store,now,20,{version:1,focus:'listening',lessonId:null}).tasks[0].done,false,'Reading cannot complete listening');
 assert.equal(dailyPlan(store,now,20,{version:1,focus:'reading',lessonId:null}).tasks.find(t=>t.id==='application').done,true);
 raw['english-skills-v1']=JSON.stringify([{id:'listening-today',kind:'listening',taskId:listeningTasks[0].id,at:new Date(now).toISOString(),correct:false,assisted:true}]);
 assert.equal(dailyPlan(store,now,20,{version:1,focus:'listening',lessonId:null}).tasks.find(t=>t.id==='application').done,true,'Assisted activity records participation');
 console.log('个人路线规则通过：六重点/三预算、具体语法直达、异领域及异知识点完成隔离、到期、只读、非法偏好与身份键隔离。');
}
