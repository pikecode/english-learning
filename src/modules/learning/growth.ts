import { readWordBank, wordBankEntries, wordBankKey, type WordBankState } from "./word-bank";
import { readStateStrict } from "./progress";
import { lessons } from "./content";
import { passages, readPassageStateStrict } from "./passages";
import { readSkillRecordsStrict } from "./skills";
import { readingTasks, listeningTasks, writingTasks } from "./skill-content";
import { clozeTasks } from "./cloze";
import { wordFormTasks } from "./word-form";
import { shortAnswerTasks } from "./short-answer";
import { oralResponseTasks } from "./oral-response";
import { sentenceTasks } from "./sentence-expression";
import { readSentenceStateStrict, sentenceExpressionKey, sentenceMirrorOwnerKey, type SentenceState } from "./sentence-expression-evidence";
export const growthRuleVersion = "growth-v1";
export const growthDay = (at: number) => new Date(at + 8 * 3600000).toISOString().slice(0,10);
const key = (...parts: string[]) => JSON.stringify(parts);
const knownWords = new Set(wordBankEntries.map(entry=>entry.id));
const knownSentences = new Set(sentenceTasks.map(task=>task.id));
export function wordGrowthPoints(state: WordBankState, ids: readonly string[], now: number) {
  return [...new Set(ids)].reduce((sum,id)=>{const entry=state.entries[id];return sum+(!knownWords.has(id)||!entry||entry[0]>now?0:2+Number(entry[4].some(review=>review[1]<=now)));},0);
}
export function sentenceDayGrowth(state: SentenceState, taskId: string, at: number, now: number) {
  if(!knownSentences.has(taskId))return 0;
  const events=state.attempts.filter(event=>Date.parse(event.at)<=now && state.versions[event.versionId].taskId===taskId && growthDay(Date.parse(event.at))===growthDay(at));
  return events.length ? events.some(event=>event.check==="matched") ? 3 : 2 : 0;
}
interface Fact { id:string; target:string; version:string; at:number; passed:boolean; assisted:boolean; scored:boolean; review:boolean; context:boolean; canCorrect:boolean }
export interface GrowthBadge { id:string; title:string; evidence:string; earned:boolean }
/** Recomputed personal feedback, never an exchangeable balance or mastery score. */
export function learningGrowth(storage: Pick<Storage,"getItem">, now: number) {
  if(!Number.isFinite(now))throw Error("成长记录时间无法识别。");
  const owner=storage.getItem("english-local-owner-v1")||"guest";
  const bank=readWordBank(storage.getItem(wordBankKey));if(!bank)throw Error("词卡成长记录无法读取。");
  const grammar=readStateStrict(storage.getItem("english-learning-v1"));
  const skills=readSkillRecordsStrict(storage.getItem("english-skills-v1"));
  const courses=readPassageStateStrict(storage.getItem("english-passages-v1"));
  const sentences=readSentenceStateStrict(storage.getItem(sentenceMirrorOwnerKey)===owner?storage.getItem(sentenceExpressionKey):null);
  const facts:Fact[]=[], units=new Set<string>();
  let wordPoints=0,passagePoints=0,wordReview=false;
  for(const entry of wordBankEntries){const value=bank.entries[entry.id];if(!value||value[0]>now)continue;wordPoints+=wordGrowthPoints(bank,[entry.id],now);units.add(key("word",entry.id));if(value[4].some(review=>review[1]<=now))wordReview=true;}
  for(const passage of passages){const value=courses[passage.id];if(!value||Date.parse(value.updatedAt)>now)continue;
    for(let index=0;index<passage.sentences.length;index++)for(const [phase,exists]of[["listen",value.listened.includes(index)],["follow",value.followed.includes(index)],["recall",Object.hasOwn(value.recalled,String(index))]] as const){if(exists){passagePoints+=2;units.add(key("passage",passage.id,String(index),phase));}}
    if(value.transfer){passagePoints+=2;units.add(key("passage",passage.id,"transfer"));}
  }
  for(const event of new Map(grammar.attempts.map(event=>[event.id,event])).values())if(event.mode!=="diagnostic" && lessons.some(lesson=>lesson.id===event.lessonId))facts.push({id:key("grammar",event.id),target:key("grammar",event.lessonId),version:key("grammar",event.lessonId),at:Date.parse(event.at),passed:event.correct===event.total,assisted:event.hinted,scored:true,review:event.mode==="review",context:false,canCorrect:false});
  const catalogs={reading:readingTasks,listening:listeningTasks,writing:writingTasks,cloze:clozeTasks,"word-form":wordFormTasks,"oral-response":oralResponseTasks,"short-answer":shortAnswerTasks};
  for(const event of new Map(skills.map(event=>[event.id,event])).values()){
    if(!catalogs[event.kind].some(task=>task.id===event.taskId))continue;
    if(event.kind==="short-answer"&&!shortAnswerTasks.some(task=>task.id===event.taskId&&task.questions.some(question=>question.id===event.questionId)))continue;
    if(event.kind==="writing"&&!event.text?.trim())continue;
    const target=key("skill",event.kind,event.taskId!,...(event.kind==="short-answer"?[event.questionId!]:[])),scored=event.kind!=="writing"&&event.kind!=="oral-response";
    facts.push({id:key("skill",event.id),target,version:target,at:Date.parse(event.at),passed:scored&&event.correct===true,assisted:event.assisted,scored,review:false,context:false,canCorrect:false});
  }
  for(const event of new Map(sentences.attempts.map(event=>[event.id,event])).values()){
    const version=sentences.versions[event.versionId];if(!knownSentences.has(version.taskId))continue;
    facts.push({id:key("sentence",event.id),target:key("sentence",version.taskId),version:key("sentence",event.versionId),at:Date.parse(event.at),passed:event.check==="matched",assisted:event.assisted,scored:true,review:false,context:version.stage==="context-check",canCorrect:true});
  }
  const past=facts.filter(fact=>fact.at<=now).sort((a,b)=>a.at-b.at||a.id.localeCompare(b.id));
  const buckets=new Map<string,{points:number;day:string;target:string}>();
  const history=new Map<string,Fact[]>();
  let correction=false,help=false,context=false,returned=false,checked=wordReview;
  for(const fact of past){
    const day=growthDay(fact.at),id=key(growthRuleVersion,day,fact.target),points=fact.scored&&fact.passed?3:2;
    const previous=buckets.get(id);if(!previous||previous.points<points)buckets.set(id,{points,day,target:fact.target});units.add(fact.target);
    const before=history.get(fact.version)||[];
    // Only immutable sentence versions prove that the same expression was corrected.
    if(fact.canCorrect&&fact.scored&&fact.passed&&before.some(old=>old.at<fact.at&&!old.passed))correction=true;
    if(before.some(old=>fact.at-old.at>=86400000))returned=true;
    before.push(fact);history.set(fact.version,before);
    help ||= fact.assisted;context ||= fact.context&&fact.passed&&!fact.assisted;checked ||= fact.review;
  }
  const today=growthDay(now),activityPoints=[...buckets.values()].reduce((sum,b)=>sum+b.points,0),dailyPoints=[...buckets.values()].filter(b=>b.day===today).reduce((sum,b)=>sum+b.points,0),total=wordPoints+passagePoints+activityPoints;
  const badges:GrowthBadge[]=[
    {id:"first-step",title:"我迈出了第一步",evidence:"至少一个学习步骤已保存。",earned:units.size>0},
    {id:"five-steps",title:"我能一点点积累",evidence:"五个不同学习步骤留下了记录。",earned:units.size>=5},
    {id:"checked",title:"我愿意回来检查",evidence:"保存过词卡检查或专项复习；不要求答对。",earned:checked},
    {id:"help",title:"我会借助帮助继续练",evidence:"语法、应用或整句中有保存的帮助事实。",earned:help},
    {id:"corrected",title:"我能把表达核对清楚",evidence:"同版本整句先待核对，之后有严格更晚的参考吻合记录。",earned:correction},
    {id:"returned",title:"我愿意隔一段时间再练",evidence:"同一目标间隔至少24小时留下练习记录，不等于已记牢。",earned:returned},
    {id:"context",title:"我能试着换个情境",evidence:"一个换情境整句参考吻合，且未额外用提示。",earned:context},
  ];
  return {version:growthRuleVersion,owner,total,wordPoints,passagePoints,activityPoints,dailyPoints,activityDays:new Set([...buckets.values()].map(b=>b.day)).size,steps:units.size,badges,earned:badges.filter(b=>b.earned).length};
}
