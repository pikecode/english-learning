import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';

export async function checkQuestionEvidence(load){
 const {lessons}=await load('content');
 const {emptyState,readState,readStateStrict,recordAttempt}=await load('progress');
 const originalEmpty=JSON.stringify(emptyState);
 const {createQuestionVersion,questionVersionId,withQuestionVersions}=await load('question-evidence');
 const {parseSnapshot}=await load('backup');const {mergeSnapshots,SyncConflict}=await load('sync-merge');
 const {readGrammarCursorStrict}=await load('grammar-session');
 const lesson=lessons.find(item=>item.id==='be-verbs'),q=lesson.practice[0];
 const version=createQuestionVersion(lesson.id,lesson.title,q),id=questionVersionId(version);
 const snapshot=state=>({'english-learning-v1':JSON.stringify(state)});
 const at='2026-11-20T00:00:00Z';
 const event={id:'question-event',lessonId:lesson.id,mode:'practice',at,correct:1,total:1,hinted:false,responses:[[0,id,q.answer,0,null]]};
 const valid=recordAttempt(withQuestionVersions(emptyState,[version]),event);
 assert.deepEqual(readStateStrict(JSON.stringify(valid)),valid);assert.deepEqual(readState(JSON.stringify(valid)),valid);assert.ok(parseSnapshot(snapshot(valid)));
 assert.deepEqual(recordAttempt(valid,event),valid);
 assert.equal(Object.keys(withQuestionVersions(valid,[structuredClone(version)]).questionVersions).length,1);
 assert.equal(questionVersionId({question:structuredClone(version.question),lessonTitle:version.lessonTitle,lessonId:version.lessonId}),id);
 const ordered=createQuestionVersion(lesson.id,lesson.title,{...q,wordMeanings:{i:'我',student:'学生'}});
 assert.equal(questionVersionId(ordered),questionVersionId({...ordered,question:{...ordered.question,wordMeanings:{student:'学生',i:'我'}}}));
 const changed=createQuestionVersion(lesson.id,lesson.title,{...q,explanation:q.explanation+'（修订说明）'}),changedId=questionVersionId(changed);
 assert.notEqual(changedId,id);const withBoth=withQuestionVersions(valid,[changed]);assert.equal(Object.keys(withBoth.questionVersions).length,2);assert.equal(withBoth.questionVersions[id].question.explanation,q.explanation);
 const collision={...emptyState,questionVersions:{[changedId]:version}},collisionRaw=JSON.stringify(collision);
 assert.throws(()=>withQuestionVersions(collision,[changed]));assert.equal(JSON.stringify(collision),collisionRaw);
 const invalid=[];
 for(const mutate of [
  value=>{value.questionVersions=null;},value=>{value.questionVersions=[];},
  value=>{value.questionVersions[id].question.prompt+=' changed';},value=>{value.questionVersions[id].question.translation=null;},
  value=>{value.questionVersions[id].futureField=true;},value=>{value.questionVersions[id].question.futureField=true;},
  value=>{value.attempts[0].responses=null;},value=>{value.attempts[0].responses=[];},
  value=>{value.attempts[0].responses[0][0]=-1;},value=>{value.attempts[0].responses[0][0]=1;},
  value=>{value.attempts[0].responses[0][1]='missing-version';},value=>{value.attempts[0].responses[0][2]=99;},
  value=>{value.attempts[0].responses[0][3]=true;},value=>{value.attempts[0].responses[0][3]=1;},
  value=>{value.attempts[0].responses[0][4]=-1;},value=>{value.attempts[0].responses[0][4]=3600001;},
  value=>{value.attempts[0].correct=0;},value=>{value.attempts[0].hinted=true;},
  value=>{value.attempts[0].responses.push(structuredClone(value.attempts[0].responses[0]));},
  value=>{value.attempts[0].responses[0].push('extra');},
 ]){const value=structuredClone(valid);mutate(value);invalid.push(value);}
 for(const value of invalid){const raw=JSON.stringify(value);assert.throws(()=>readStateStrict(raw));assert.equal(parseSnapshot(snapshot(value)),null);assert.deepEqual(readState(raw),emptyState);}
 const skipped={...event,id:'skipped',correct:0,responses:[[0,id,null,0,null]]};assert.ok(readStateStrict(JSON.stringify(recordAttempt(withQuestionVersions(emptyState,[version]),skipped))));
 const partial={...event,id:'legacy-partial',total:2,hinted:true,responses:[[1,id,q.answer,0,null]]};assert.ok(readStateStrict(JSON.stringify(recordAttempt(withQuestionVersions(emptyState,[version]),partial))));
 const duplicates={...valid,attempts:[{...event,correct:0,responses:[[0,id,(q.answer+1)%q.choices.length,0,null]]},{...event,correct:0,responses:[[0,id,(q.answer+2)%q.choices.length,0,null]]}]};assert.throws(()=>readStateStrict(JSON.stringify(duplicates)));
 const legacy={...event,id:'legacy'};delete legacy.responses;assert.ok(recordAttempt(withQuestionVersions(emptyState,[version]),legacy).questionVersions[id]);
 assert.deepEqual(readStateStrict(JSON.stringify(recordAttempt(emptyState,legacy))).attempts[0],legacy);
 const draftCursor={version:1,session:{id:'evidence-cursor',mode:'practice',lesson,questions:lesson.practice,sourceLessonIds:lesson.practice.map(()=>lesson.id)},index:0,choice:q.answer,submitted:true,hinted:false,usedHint:false,score:1,finished:false,answers:[[0,q.answer,0,null]],currentHelp:false};
 assert.ok(readGrammarCursorStrict(JSON.stringify(draftCursor)));
 for(const mutate of [value=>{value.answers=null;},value=>{value.answers[0][0]=1;},value=>{value.answers[0][1]=99;},value=>{value.answers[0][2]=1;},value=>{value.answers[0][3]=-1;},value=>{value.score=0;},value=>{value.currentHelp=true;},value=>{value.hinted=true;},value=>{value.answers.push([...value.answers[0]]);},value=>{value.answers[0].push('extra');}]){const bad=structuredClone(draftCursor);mutate(bad);assert.throws(()=>readGrammarCursorStrict(JSON.stringify(bad)));assert.equal(parseSnapshot({'english-grammar-session-v1':JSON.stringify(bad)}),null);}
 const sticky={...draftCursor,usedHint:true,currentHelp:true,answers:[[0,q.answer,1,null]]};assert.ok(readGrammarCursorStrict(JSON.stringify(sticky)));
 assert.ok(readGrammarCursorStrict(JSON.stringify({...sticky,index:1,choice:null,submitted:false,currentHelp:false})));
 assert.ok(readGrammarCursorStrict(JSON.stringify({...draftCursor,index:1,choice:null,submitted:false,usedHint:true,currentHelp:null,answers:[]})));
 const oldCursor=structuredClone(draftCursor);delete oldCursor.answers;delete oldCursor.currentHelp;assert.equal(readGrammarCursorStrict(JSON.stringify(oldCursor)).answers,undefined);
 assert.ok(createQuestionVersion(lesson.id,lesson.title,{...q,hint:'',explanation:'',translation:''}));
 const other=lessons.find(item=>item.id==='noun-number'),otherVersion=createQuestionVersion(other.id,other.title,other.practice[0]),otherId=questionVersionId(otherVersion);
 const otherEvent={...event,id:'other-event',lessonId:other.id,at:'2026-11-21T00:00:00Z',responses:[[0,otherId,other.practice[0].answer,0,2500]]};
 const otherState=recordAttempt(withQuestionVersions(emptyState,[otherVersion]),otherEvent);
 const merged=JSON.parse(mergeSnapshots({},snapshot(valid),snapshot(otherState))['english-learning-v1']);
 assert.equal(merged.attempts.length,2);assert.equal(Object.keys(merged.questionVersions).length,2);assert.ok(readStateStrict(JSON.stringify(merged)));
 const altered=structuredClone(withBoth);altered.attempts[0].responses[0][1]=changedId;
 assert.ok(readStateStrict(JSON.stringify(altered)));
 for(const [local,remote]of [[snapshot(altered),snapshot(valid)],[snapshot(valid),snapshot(altered)],[snapshot({...valid,attempts:[]}),snapshot(valid)],[{},snapshot(valid)]])assert.throws(()=>mergeSnapshots(snapshot(valid),local,remote),SyncConflict);
 const allVersions=lessons.flatMap(item=>[...item.practice,...item.review].map(question=>createQuestionVersion(item.id,item.title,question)));
 const capacity={...withQuestionVersions(emptyState,allVersions),attempts:[]},base=Date.parse('2026-01-01T00:00:00Z');
 for(let day=0;day<365;day++){
  const item=lessons[day%lessons.length];capacity.attempts.push({id:randomUUID(),lessonId:item.id,mode:'practice',at:new Date(base+day*86400000).toISOString(),correct:item.practice.length,total:item.practice.length,hinted:false,responses:item.practice.map((question,index)=>[index,questionVersionId(createQuestionVersion(item.id,item.title,question)),question.answer,0,3000])});
 }
 const raw=JSON.stringify(capacity);assert.ok(raw.length<400000,`365-day evidence uses ${raw.length} characters`);assert.ok(readStateStrict(raw));assert.ok(parseSnapshot(snapshot(capacity)));
 assert.equal(JSON.stringify(emptyState),originalEmpty);
 console.log(`逐题证据规则通过：旧记录、版本复用/更新、冲突拒绝、明细一致性、跳过/部分未知、备份和双端合并；全题目版本及365次构造专项共${raw.length}字符。`);
 return {valid,capacity,historical:altered};
}
