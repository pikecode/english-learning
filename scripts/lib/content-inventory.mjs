import fs from 'node:fs';
const root = new URL('../../', import.meta.url);
const readJSON = file => JSON.parse(fs.readFileSync(new URL(file, root), 'utf8'));
export function contentInventory({passages,lessons,listeningTasks,readingTasks,writingTasks}) {
  const bank=readJSON('src/modules/learning/word-bank-content.json');
  const main=readJSON('resources/reviewed/curriculum-vocabulary-index.json');
  const ids=new Set(main.entries.map(entry=>entry.id));
  const primary=new Set(bank.entries.filter(entry=>ids.has(entry.sourceEntryId)).map(entry=>entry.sourceEntryId));
  const expansion=readJSON('src/modules/learning/passage-expansion.json');
  const short=readJSON('src/modules/learning/short-answer-content.json');
  const cloze=readJSON('src/modules/learning/cloze-content.json');
  return {
    expansionPassages:expansion.passages.length,expansionAudio:expansion.passages.reduce((sum,p)=>sum+p.sentences.length+p.words.length,0),
    passages:passages.length,sentences:passages.reduce((sum,p)=>sum+p.sentences.length,0),targets:passages.reduce((sum,p)=>sum+p.words.length,0),linked:expansion.wordBankLinks.length,
    words:bank.entries.length,primary:primary.size,sourceTotal:main.entries.length,supplement:bank.entries.filter(entry=>!ids.has(entry.sourceEntryId)).length,
    foundation:bank.entries.filter(entry=>entry.foundation).length,foundationPrimary:main.entries.filter(entry=>entry.level2Marker && primary.has(entry.id)).length,foundationSource:main.entries.filter(entry=>entry.level2Marker).length,
    examples:bank.entries.reduce((sum,entry)=>sum+entry.sentences.length,0),audio:bank.entries.reduce((sum,entry)=>sum+1+entry.sentences.length,0),
    lessons:lessons.length,questions:lessons.reduce((sum,lesson)=>sum+lesson.practice.length+lesson.review.length,0),listening:listeningTasks.filter(task=>!task.noticeId).length,listeningNotices:new Set(listeningTasks.filter(task=>task.noticeId).map(task=>task.noticeId)).size,listeningQuestions:listeningTasks.filter(task=>task.noticeId).length,reading:readingTasks.filter(task=>!task.textId).length,readingTexts:new Set(readingTasks.filter(task=>task.textId).map(task=>task.textId)).size,readingQuestions:readingTasks.filter(task=>task.textId).length,writing:writingTasks.length,
    sentenceExpressions:readJSON("src/modules/learning/sentence-expression-content.json").tasks.length,sentenceGoals:new Set(readJSON("src/modules/learning/sentence-expression-content.json").tasks.map(task=>task.goalId)).size,
    oral:readJSON("src/modules/learning/oral-response-content.json").tasks.length,wordForms:readJSON("src/modules/learning/word-form-content.json").tasks.length,cloze:cloze.texts.length,clozeBlanks:cloze.texts.reduce((sum,text)=>sum+text.blanks.length,0),
    short:short.tasks.length,shortQuestions:short.tasks.reduce((sum,task)=>sum+task.questions.length,0),
  };
}
export function checkDocumentationSummary(data, update=false) {
  const vocabulary=`${data.words} 个词卡，覆盖 ${data.primary} 个主表来源词及 ${data.supplement} 个附表词，配 ${data.examples} 句例句和 ${data.audio} 段词卡音频。`;
  const all=[`- ${data.passages} 篇场景短文、${data.sentences} 个句子、${data.targets} 个目标词位置（同词可复现），其中 ${data.linked} 篇关联词卡。`,`- ${vocabulary}`,`- ${data.lessons} 个专项微课、${data.questions} 道学习与复测题。`,`- ${data.listening} 个短句听记及 ${data.listeningNotices} 段 ${data.listeningQuestions} 题通知听记、${data.reading} 个安排表阅读及 ${data.readingTexts} 篇 ${data.readingQuestions} 题短文选择阅读、${data.writing} 个写作任务，以及 ${data.short} 篇 ${data.shortQuestions} 题阅读简答。另有 ${data.cloze} 篇 ${data.clozeBlanks} 空语篇词汇训练和 ${data.wordForms} 题原创词形练习，以及 ${data.oral} 个口头回应自评情境，另有 ${data.sentenceExpressions} 题 ${data.sentenceGoals} 类整句改写。`].join('\n');
  const mainStatus = data.primary === data.sourceTotal ? "全部来源词条均已有词卡课程" : `已上线 ${data.primary} 条，尚余 ${data.sourceTotal-data.primary} 条课程`;
  const changes=[['README.md',all],['docs/development-status.md',all],['docs/word-bank.md',`${vocabulary}\n\n主表参考目录共 ${data.sourceTotal} 个来源词条，${mainStatus}；年度上海目标范围仍需核验。\n\n基础路径共 ${data.foundation} 词。主表二级标记词已上线 ${data.foundationPrimary} / ${data.foundationSource} 条，另含日历附表；课程上线不等于学生掌握。`],['docs/passage-expansion.md',`全部课程合计 ${data.passages} 篇、${data.sentences} 句、${data.targets} 个目标词位置（同词可复现），其中 ${data.linked} 篇关联词卡。

扩充JSON含 ${data.expansionPassages} 篇，配 ${data.expansionAudio} 段词句音频。`]].map(([file,body])=>{
    const location=new URL(file,root),old=fs.readFileSync(location,'utf8');
    const pattern=/<!-- content-summary:start -->[\s\S]*?<!-- content-summary:end -->/g;
    if ((old.match(pattern) ?? []).length!==1) throw Error(`文档缺少唯一的课程统计标记：${file}`);
    const block=`<!-- content-summary:start -->\n${body}\n<!-- content-summary:end -->`;
    const next=old.replace(pattern,()=>block);
    if(!update && next!==old) throw Error(`文档课程统计与实际内容不一致：${file}。请运行 npm run update:content-docs。`);
    return {location,old,next};
  });
  if(update) for(const {location,old,next} of changes) if(old!==next) fs.writeFileSync(location,next);
  console.log(update ? '已按核验后的内容更新课程统计。' : '课程统计与README、开发状态、词卡及短文文档一致。');
}
