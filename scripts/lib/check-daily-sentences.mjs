import assert from 'node:assert/strict';
export async function checkDailySentences(load){
 const {dailyPlan}=await load('daily-plan'),e=await load('sentence-expression-evidence'),m=await load('sentence-expression'),{lessons}=await load('content');
 const now=Date.parse('2026-11-23T02:00:00Z'),raw={},store={getItem:key=>raw[key]??null};
 const grammar=(id,at,mode='practice')=>({id,at:new Date(at).toISOString(),lessonId:lessons[0].id,mode,correct:0,total:1,hinted:true});
 const setGrammar=attempts=>raw['english-learning-v1']=JSON.stringify({version:1,attempts,progress:{}});
 const version=i=>m.sentenceTaskVersion(m.sentenceTasks[i]);
 const record=(state,i,id,at,assisted=false,text=version(i).modelAnswer)=>e.recordSentenceAttempt(state,version(i),{id,at:new Date(at).toISOString(),versionId:e.sentenceVersionId(version(i)),text,assisted,check:e.sentenceCheck(version(i),text),elapsedMs:null});
 const setSentence=state=>{raw[e.sentenceExpressionKey]=JSON.stringify(state);raw[e.sentenceMirrorOwnerKey]='guest';};
 const slot=()=>dailyPlan(store,now,20).tasks.find(t=>t.id==='grammar');
 assert.equal(slot().destination,'grammar');setGrammar([grammar('diagnostic',now-86400000,'diagnostic'),grammar('unknown',now-1000)]);let parsed=JSON.parse(raw['english-learning-v1']);parsed.attempts[1].lessonId='future-lesson';raw['english-learning-v1']=JSON.stringify(parsed);assert.equal(slot().destination,'grammar');
 setGrammar([grammar('yesterday',now-86400000)]);assert.equal(slot().destination,'sentences');assert.equal(slot().done,false);
 let state=record(e.emptySentenceState(),2,'old-weak',now-2*86400000,true);setSentence(state);assert.equal(slot().due,true);assert.match(slot().title,/be句的一般疑问/);
 const original=JSON.stringify(raw);for(const [budget,count,minutes]of[[20,4,20],[30,6,30],[45,8,42]]){const p=dailyPlan(store,now,budget);assert.equal(p.tasks.length,count);assert.equal(p.estimatedMinutes,minutes);assert.equal(p.completed,0);assert.equal(p.tasks.filter(t=>t.id==='grammar').length,1);}assert.equal(JSON.stringify(raw),original);
 setGrammar([grammar('earlier',now-3*86400000)]);assert.equal(slot().destination,'grammar');
 setGrammar([grammar('newest',now-86400000)]);state=record(state,0,'today-pending',now-1000,false,'She not is ready.');setSentence(state);assert.equal(slot().done,true);assert.equal(slot().due,false);assert.equal(slot().destination,'sentences');assert.match(slot().evidence,/还需核对/);assert.equal(dailyPlan(store,now,20).completed,1);
 state=record(state,0,'today-repeat',now,true);setSentence(state);assert.equal(dailyPlan(store,now,20).completed,1);assert.match(slot().evidence,/借助帮助/);
 setGrammar([grammar('today-tie',now)]);assert.equal(slot().destination,'grammar');assert.equal(dailyPlan(store,now,20).completed,1);
 setGrammar([grammar('earlier',now-86400000)]);setSentence(e.recordSentenceReference(e.emptySentenceState(),version(0),new Date(now).toISOString()));assert.equal(slot().done,false);
 setSentence(record(e.emptySentenceState(),0,'future',now+1000));assert.equal(slot().done,false);
 let old=version(0);old.explanation+=' Old version.';const oldId=e.sentenceVersionId(old);setSentence(e.recordSentenceAttempt(e.emptySentenceState(),old,{id:'old-version',at:new Date(now).toISOString(),versionId:oldId,text:old.modelAnswer,assisted:false,check:'matched',elapsedMs:null}));assert.equal(slot().done,false);
 raw[e.sentenceExpressionKey]='{bad';assert.throws(slot);assert.equal(raw[e.sentenceExpressionKey],'{bad');raw[e.sentenceMirrorOwnerKey]='other';assert.equal(slot().destination,'sentences');raw['english-local-owner-v1']='other';assert.throws(slot);delete raw['english-local-owner-v1'];
 setSentence(record(e.emptySentenceState(),0,'boundary',Date.parse('2026-11-22T15:59:59.999Z')));assert.equal(slot().done,false);setSentence(record(e.emptySentenceState(),0,'boundary-new',Date.parse('2026-11-22T16:00:00Z')));assert.equal(slot().done,true);
 console.log('每日整句规则通过：共用预算/任务数、类别轮换、薄弱推荐、当天保存不追加、重复/提示/未知/旧版/未来隔离、身份/损坏与上海跨日；计划只读。');
}
