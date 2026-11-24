import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
export async function checkGrammarConfidence(load, fixture) {
  const {appendReviewConfidence:add,latestReviewConfidence:latest}=await load('grammar-confidence');
  const {readStateStrict}=await load('progress');
  const {mergeSnapshots}=await load('sync-merge');
  const {parseSnapshot}=await load('backup');
  const state=fixture.valid, attempt=state.attempts[0], at='2026-11-21T00:00:00Z';
  const a=['self-a',at,attempt.id,0,2], b=['self-b',at,attempt.id,0,0];
  const left=add(state,a),right=add(state,b);
  assert.deepEqual(left.attempts,state.attempts);assert.deepEqual(left.progress,state.progress);assert.deepEqual(left.questionVersions,state.questionVersions);
  assert.equal(add(left,a),left);assert.throws(()=>add(left,[...a.slice(0,4),1]));
  assert.deepEqual(readStateStrict(JSON.stringify(left)),left);
  for(const row of [['bad',at,'unknown',0,1],['bad',at,attempt.id,9,1],['bad',at,attempt.id,0,true]]) assert.throws(()=>add(state,row));
  const both=add(left,b);assert.equal(latest(both.reviewConfidence,attempt.id,0)[4],0);
  assert.equal(latest([...both.reviewConfidence].reverse(),attempt.id,0)[4],0);
  assert.equal(latest(both.reviewConfidence,attempt.id,0,0),undefined);
  const snapshot=value=>({'english-learning-v1':JSON.stringify(value)});
  const merged=JSON.parse(mergeSnapshots(snapshot(state),snapshot(left),snapshot(right))['english-learning-v1']);
  assert.equal(merged.reviewConfidence.length,2);assert.deepEqual(merged.attempts,state.attempts);readStateStrict(JSON.stringify(merged));
  assert.throws(()=>mergeSnapshots(snapshot(left),snapshot(state),snapshot(left)));
  assert.throws(()=>mergeSnapshots(snapshot(left),snapshot({...left,reviewConfidence:[b]}),snapshot(left)));
  const newer=['self-new','2026-11-22T00:00:00Z',attempt.id,0,1];
  assert.deepEqual(latest([newer,a],attempt.id,0),newer);
  const future=['self-future','2099-01-01T00:00:00Z',attempt.id,0,2];
  assert.deepEqual(latest([future,newer,a],attempt.id,0,Date.parse('2026-11-23T00:00:00Z')),newer);
  assert.deepEqual(readStateStrict(JSON.stringify(state)),state);
  const invalid=[];
  for(const mutate of [
    value=>{value.reviewConfidence=null;}, value=>{value.reviewConfidence={};},
    value=>{value.reviewConfidence[0].push('extra');}, value=>{value.reviewConfidence[0][0]='';},
    value=>{value.reviewConfidence[0][1]='not-a-date';}, value=>{value.reviewConfidence[0][3]=-1;},
    value=>{value.reviewConfidence[0][4]=3;}, value=>{value.reviewConfidence[0][4]=null;},
    value=>{value.reviewConfidence[0][4]=false;}, value=>{value.reviewConfidence[0][2]='unknown';},
    value=>{value.reviewConfidence[0][3]=99;}, value=>{value.attempts[0].responses[0][2]=null;value.attempts[0].correct=0;},
    value=>{delete value.attempts[0].responses;},
    value=>{value.reviewConfidence.push([...a.slice(0,4),1]);},
  ]) {const value=structuredClone(left);mutate(value);invalid.push(value);assert.throws(()=>readStateStrict(JSON.stringify(value)));assert.equal(parseSnapshot(snapshot(value)),null);}
  assert.ok(parseSnapshot(snapshot(merged)));
  const simultaneous=JSON.parse(mergeSnapshots({},snapshot(left),snapshot(right))['english-learning-v1']);
  assert.equal(simultaneous.reviewConfidence.length,2);
  const unusualLeft=add(state,['__proto__',at,attempt.id,0,0]);
  const unusualRight=add(state,['constructor',at,attempt.id,0,1]);
  const unusual=JSON.parse(mergeSnapshots(snapshot(state),snapshot(unusualLeft),snapshot(unusualRight))['english-learning-v1']);
  assert.deepEqual(unusual.reviewConfidence.map(event=>event[0]).sort(),['__proto__','constructor']);
  const capacity=structuredClone(fixture.capacity);
  capacity.reviewConfidence=capacity.attempts.flatMap(event=>event.responses.map(row=>[randomUUID(),event.at,event.id,row[0],2]));
  const raw=JSON.stringify(capacity);
  assert.ok(raw.length<400000);assert.ok(parseSnapshot(snapshot(capacity)));assert.deepEqual(readStateStrict(raw),capacity);
  assert.deepEqual(capacity.attempts,fixture.capacity.attempts);
  assert.equal(fixture.capacity.reviewConfidence,undefined);
  fixture.confidence={valid:left,invalid,capacity};
  console.log('回顾自评规则通过：追加与幂等、原作答不变、非法引用拒绝、实际时间与保守并列、双端合并及历史修改/删除拒绝。');
  console.log(`构造容量：306题版本、365次专项和${capacity.reviewConfidence.length}项回顾自评共${raw.length}字符，未扩大400000字符限制。`);
}
