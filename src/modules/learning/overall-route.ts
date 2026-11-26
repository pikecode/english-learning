import { learningGoals } from "./learning-goals";
import { provisionalGrammarKnowledge } from "./curriculum";
import { readStateStrict } from "./progress";
import type { LearningFocus } from "./learning-route";
export interface RoutePace { days: 3 | 5 | 6; words: 5 | 10 | 20; grammar: 2 | 4 | 6 }
export const defaultRoutePace: RoutePace = { days: 5, words: 10, grammar: 4 };
export function overallRoute(storage: Pick<Storage,"getItem">, now: number, pace: RoutePace = defaultRoutePace) {
  if (![3,5,6].includes(pace.days)||![5,10,20].includes(pace.words)||![2,4,6].includes(pace.grammar)) throw Error("计划节奏无法识别。");
  const goals=learningGoals(storage,now),grammar=readStateStrict(storage.getItem("english-learning-v1"));
  const sampled=provisionalGrammarKnowledge(grammar,now),words=goals.rows.find(row=>row.id==="words")!,language=goals.rows.find(row=>row.id==="grammar")!;
  const due=goals.rows.filter(row=>row.due>0);
  const weak=goals.rows.filter(row=>row.pending+row.assisted>0);
  const priority=due[0]??weak[0]??null;
  const week: {label:string;focus:LearningFocus;goal:string}[]=[
    {label:"第1次",focus:"balanced",goal:priority?`先处理${priority.label}中的到期或薄弱项，再完成组合练习。`:"用组合练习找起点，不把未测目标默认当作已经不会。"},
    {label:"第2次",focus:"grammar",goal:"补一个语法薄弱点；已抽样通过的点暂缓基础讲解。"},
    {label:"第3次",focus:"reading",goal:"把词句放进阅读里，练习找依据。"},
    {label:"第4次",focus:"listening",goal:"换听力信息任务，检验是否需要文字帮助。"},
    {label:"第5次",focus:"writing",goal:"变换整句并写一小段，再回顾仍需巩固的地方。"},
    {label:"第6次",focus:"balanced",goal:"混合检查已练内容，剩余时间用于复习或休息。"},
  ];
  return {goals,priority,sampledCount:sampled.size,
    scenarios:{words:{remaining:words.unseen,weeks:Math.ceil(words.unseen/(pace.words*pace.days))},grammar:{remaining:language.unseen,weeks:Math.ceil(language.unseen/pace.grammar)}},
    week:week.slice(0,pace.days),budget:goals.budget,pace,
    summary:priority?`先复习${priority.label}中的薄弱项，再推进未练内容。`:"先按组合任务试学，保存几次真实练习后再判断个人缺口。"};
}
