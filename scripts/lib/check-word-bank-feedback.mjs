import assert from 'node:assert/strict';
export async function checkWordBankFeedback(load) {
  const {emptyWordBank,learnBankWord,wordBankEntries}=await load('word-bank');
  const {nearbyWordGoal,nextWordRound,wordRoundFeedback,wordStageDistribution}=await load('word-bank-feedback');
  const now=Date.parse('2026-11-22T12:00:00Z');
  const foundation=wordBankEntries.filter(entry=>entry.foundation);
  let state=emptyWordBank();
  assert.equal(nearbyWordGoal(state).remaining,5);
  for(const entry of foundation.slice(0,4))state=learnBankWord(state,entry.id,now);
  assert.deepEqual([nearbyWordGoal(state).value,nearbyWordGoal(state).remaining],[4,1]);
  state=learnBankWord(state,foundation[4].id,now);
  assert.deepEqual([nearbyWordGoal(state).value,nearbyWordGoal(state).target],[0,10]);
  for(const entry of foundation.slice(5,-1))state=learnBankWord(state,entry.id,now);
  const last=nearbyWordGoal(state);assert.equal(last.remaining,1);assert.equal(last.target,foundation.length);
  state=learnBankWord(state,foundation.at(-1).id,now);
  assert.equal(nearbyWordGoal(state).phase,'review');assert.equal(nearbyWordGoal(state).count,0);
  for(const entry of foundation)state.entries[entry.id]=[now,now+86400000,3,1,[]];
  assert.equal(nearbyWordGoal(state).complete,true);assert.ok(nearbyWordGoal(state).size>0);assert.ok(nearbyWordGoal(state).size<=5);assert.equal(nearbyWordGoal(state).value,nearbyWordGoal(state).size);
  const mixed={version:1,entries:Object.fromEntries(foundation.slice(0,4).map((entry,index)=>[entry.id,[now,now-1,index,index?1:0,index===0?[['help',now,0,1,1]]:[]]])),days:[]};
  const original=JSON.stringify(mixed),distribution=wordStageDistribution(mixed,now);
  assert.deepEqual([distribution.waiting,distribution.meaning,distribution.spelling,distribution.consolidated,distribution.latestHelp,distribution.due],[1,1,1,1,1,4]);
  assert.equal(distribution.unseen+distribution.waiting+distribution.meaning+distribution.spelling+distribution.consolidated,wordBankEntries.length);
  const reversed=structuredClone(mixed);
  reversed.entries[foundation[0].id][4]=[['latest',now,0,1,1],['older',now-1,0,1,0]];
  assert.equal(wordStageDistribution(reversed,now).latestHelp,1,'Latest help uses event time, not array order');
  reversed.entries[foundation[0].id][4][1][1]=now;
  assert.equal(wordStageDistribution(reversed,now).latestHelp,1,'Equal-time help is conservative');
  reversed.entries[foundation[0].id][4]=[['future',now+1,0,1,1]];
  assert.equal(wordStageDistribution(reversed,now).latestHelp,0,'Future feedback is not a current claim');
  const plan=nextWordRound(mixed,now);assert.equal(plan.review,4);assert.equal(plan.fresh,1);
  const feedback=wordRoundFeedback([
    {eventId:'one',wordId:foundation[0].id,outcome:'learned',mode:'learn'},
    {eventId:'one',wordId:foundation[0].id,outcome:'learned',mode:'learn'},
    {eventId:'two',wordId:foundation[1].id,outcome:'assisted',mode:'meaning'},
    {eventId:'unknown',wordId:'unknown-word',outcome:'independent',mode:'spelling'},
  ]);
  assert.equal(feedback.cards.length,2);assert.deepEqual(feedback.counts,{learned:1,independent:0,assisted:1,needsPractice:0});
  assert.equal(feedback.cards[0].term,foundation[0].term);
  assert.equal(JSON.stringify(mixed),original,'Feedback must not mutate learning evidence');
  console.log('词卡反馈规则通过：近目标跨段/末段/转复测、阶段分布与重叠帮助、到期优先、重试去重、未知词隔离及只读证据。');
}
