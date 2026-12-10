import { readWordBank, wordBankKey, wordBankIndex, wordBankTotal } from "./word-bank-meta";
import { lessons } from "./content";
import { readStateStrict } from "./progress";
import { latestSkillRecords, readSkillRecordsStrict, type SkillKind } from "./skills";
import { listeningTasks, readingTasks, writingTasks } from "./skill-content";
import { clozeTasks } from "./cloze";
import { wordFormTasks } from "./word-form";
import { shortAnswerProgress } from "./short-answer";
import { sentenceProgress, nextSentenceTask } from "./sentence-expression";
import { readSentenceStateStrict, sentenceExpressionKey, sentenceMirrorOwnerKey } from "./sentence-expression-evidence";
import { writingProgress } from "./writing";
import { oralResponseGoals } from "./oral-response";
import { passages, readPassageStateStrict } from "./passages";
import { dailyPlan } from "./daily-plan";
import { dailyBudgetPreferenceKey, readDailyBudgetPreference } from "./daily-preference";
export interface GoalRow { id: string; label: string; total: number; attempted: number; independent: number; assisted: number; pending: number; unseen: number; due: number; note: string; segment: { value: number; size: number; remaining: number } }
function row(id: string, label: string, total: number, independent: number, assisted: number, pending: number, due: number, note: string): GoalRow {
  const attempted = independent + assisted + pending;
  const start = Math.floor(Math.max(0, attempted - Number(attempted === total)) / 5) * 5;
  const target = Math.min(total, start + 5);
  return { id, label, total, attempted, independent, assisted, pending, unseen: total-attempted, due, note, segment: { value: attempted-start, size: target-start, remaining: target-attempted } };
}
/** Current catalog evidence only. Counts have different units and must not be summed into exam mastery. */
export function learningGoals(storage: Pick<Storage,"getItem">, now: number) {
  if (!Number.isFinite(now)) throw Error("目标时间无法识别。");
  const owner = storage.getItem("english-local-owner-v1") || "guest";
  const bank = readWordBank(storage.getItem(wordBankKey)); if (!bank) throw Error("词卡记录无法读取。");
  const grammar = readStateStrict(storage.getItem("english-learning-v1"));
  const records = readSkillRecordsStrict(storage.getItem("english-skills-v1")).filter(record => Date.parse(record.at) <= now);
  const sentences = readSentenceStateStrict(storage.getItem(sentenceMirrorOwnerKey) === owner ? storage.getItem(sentenceExpressionKey) : null);
  const sentence = sentenceProgress(sentences, now);
  const passageState = readPassageStateStrict(storage.getItem("english-passages-v1"));
  let budget: 20 | 30 | 45 = 20, preferenceNotice = "";
  try { budget = readDailyBudgetPreference(storage.getItem(dailyBudgetPreferenceKey(owner))); }
  catch { preferenceNotice = "时长设置暂不可读取，下一步先按20分钟安排；原设置未修改。"; }
  const plan = dailyPlan(storage, now, budget), next = plan.tasks.find(task => task.available !== false && !task.done);
  let wordIndependent=0, wordAssisted=0, wordPending=0, wordDue=0;
  for (const [id] of wordBankIndex) {
    const value=bank.entries[id]; if (!value || value[0] > now) continue;
    const latest=[...value[4]].filter(event=>event[1]<=now).sort((a,b)=>b[1]-a[1] || (a[3]===1 ? a[4]===1 ? 1:2 : 0)-(b[3]===1 ? b[4]===1 ? 1:2 : 0) || b[0].localeCompare(a[0]))[0];
    if (latest?.[3]===1) { if(latest[4]===1)wordAssisted++;else wordIndependent++; } else wordPending++;
    if(value[1]<=now)wordDue++;
  }
  const grammarLatest = new Map<string, typeof grammar.attempts[number]>();
  const strength = (event: typeof grammar.attempts[number]) => event.correct !== event.total ? 0 : event.hinted ? 1 : 2;
  for(const event of grammar.attempts) {
    if(event.mode==="diagnostic" || Date.parse(event.at)>now || !lessons.some(lesson=>lesson.id===event.lessonId))continue;
    const old=grammarLatest.get(event.lessonId),time=Date.parse(event.at),before=old?Date.parse(old.at):-Infinity;
    if(!old || time>before || (time===before && (strength(event)<strength(old) || (strength(event)===strength(old) && event.id>old.id))))grammarLatest.set(event.lessonId,event);
  }
  const grammarValues=[...grammarLatest.values()];
  const grammarIndependent=grammarValues.filter(a=>strength(a)===2).length, grammarAssisted=grammarValues.filter(a=>strength(a)===1).length;
  const simple = (id: SkillKind, label: string, tasks: readonly {id:string}[], note: string) => {
    const latest=latestSkillRecords(records,id), actual=tasks.flatMap(task=>latest.has(task.id)?[latest.get(task.id)!]:[]);
    const independent=actual.filter(a=>a.correct===true&&!a.assisted).length, assisted=actual.filter(a=>a.correct===true&&a.assisted).length;
    return row(id,label,tasks.length,independent,assisted,actual.length-independent-assisted,actual.filter(a=>(a.correct!==true||a.assisted)&&now-Date.parse(a.at)>=86400000).length,note);
  };
  const short=shortAnswerProgress(records).reduce((a,b)=>({total:a.total+b.total,independent:a.independent+b.unassistedMatched,assisted:a.assisted+b.assistedMatched,pending:a.pending+b.needsReview}),{total:0,independent:0,assisted:0,pending:0});
  // The sentence recommender owns the 24h weak-item rule; do not infer it from reference views.
  const sentenceDue = nextSentenceTask(sentences, now).dueCount;
  const rows=[
    row("grammar","语法专项",lessons.length,grammarIndependent,grammarAssisted,grammarValues.length-grammarIndependent-grammarAssisted,lessons.filter(lesson=>grammar.progress[lesson.id]?.due && Date.parse(grammar.progress[lesson.id].due!)<=now).length,"按每课最近非诊断练习；未看帮助通过指本次全对，不代表整个语法主题已掌握；旧阶段只保留到期提醒，不补造作答。"),
    row("sentences","整句表达",sentence.total,sentence.unassistedMatched,sentence.assistedMatched,sentence.pending,sentenceDue,"按当前4类8题最近参考核对；未命中参考保留待核对，不一律判错。"),
    simple("listening","听记",listeningTasks,"按当前信息项最近作答；不代表听力总体评分。"),
    simple("reading","图表与短文阅读",readingTasks,"按当前阅读题最近作答，还需用新文章检验。"),
    row("words","词卡检查",wordBankTotal,wordIndependent,wordAssisted,wordPending,wordDue,"未看帮助通过只指近期一次独立检查；认读或缺少检查明细的旧记录列为待巩固。词卡阶段见下方。"),
    simple("cloze","语篇词汇",clozeTasks,"按每空最近作答，复习仍按整篇安排。"),
    simple("word-form","词形应用",wordFormTasks,"原句与换情境题分别计数，不代表所有新语境都能应用。"),
    row("short-answer","阅读简答",short.total,short.independent,short.assisted,short.pending,0,"参考事实吻合不等于语法评分；待核对项可在能力训练中回看。"),
  ];
  const writing=writingProgress(records,writingTasks), oral=oralResponseGoals(records);
  const participation=[
    {id:"passages",label:"短文听读",count:passages.filter(p=>{const value=passageState[p.id];return value&&Date.parse(value.updatedAt)<=now&&(value.listened.length>0||value.followed.length>0||Object.keys(value.recalled).length>0||value.transfer);}).length,total:passages.length,note:"有阶段活动；背诵采用自评。"},
    {id:"writing",label:"英文写作",count:writing.filter(t=>t.attempted).length,total:writing.length,note:"已留稿，不包含自动语言评分。"},
    {id:"oral",label:"口头回应",count:oral.filter(t=>t.attempted).length,total:oral.length,note:"自报练过，不包含发音评分。"},
  ];
  return { rows, participation, next: next ? {title:next.title,evidence:next.evidence,due:next.due} : null, budget, preferenceNotice, completedToday:plan.completed,totalToday:plan.total };
}
