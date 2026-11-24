import type { SkillRecord } from "./skills";
export function writingWordCount(text: string): number {
  return (text.match(/[a-z]+(?:['’-][a-z]+)*/gi) ?? []).length;
}
export function latestWritingRecord(records: readonly SkillRecord[], taskId: string, now = Date.now()): SkillRecord | undefined {
  return writingVersions(records,taskId,now)[0];
}
export function writingProgress(records: readonly SkillRecord[], tasks: readonly { id: string; title: string }[]) {
  return tasks.map(task => {
    const latest = latestWritingRecord(records, task.id);
    const words = latest ? writingWordCount(latest.text!) : 0;
    return { ...task, attempted: Boolean(latest), words, lengthReached: Boolean(latest) && words >= 30 && words <= 50, checked: latest?.contentChecklist?.filter(Boolean).length ?? 0, assisted: latest?.assisted ?? false };
  });
}

export interface WritingHint { id: "lowercase-i" | "chinese" | "repeated-word" | "ending"; label: string; excerpt: string; suggestion: string }
/** Limited proofreading prompts, never a grammar grade or an automatic edit. */
export function writingReview(text: string, checklist?: readonly boolean[]) {
  const hints: WritingHint[] = [];
  const lowercaseI = text.match(/\bi\b/);
  if (lowercaseI) hints.push({ id:"lowercase-i", label:"核对小写 i", excerpt:text.slice(Math.max(0,lowercaseI.index!-18),lowercaseI.index!+22), suggestion:"如果这里的 i 表示“我”，通常写成大写 I；请结合原意核对。" });
  const chinese = text.match(/[\u3400-\u9fff]+/u);
  if (chinese) hints.push({id:"chinese",label:"核对中文片段",excerpt:chinese[0],suggestion:"如果这处需要用英文表达，可以先查清意思再改；专名或引用请结合任务决定。"});
  const repeated=text.match(/\b([a-z]+)\s+\1\b/i);
  if(repeated)hints.push({id:"repeated-word",label:"确认相邻重复词",excerpt:repeated[0],suggestion:"确认这两个相邻的词是否有意重复。had had、that that 等在合适语境中可能成立，不要直接删除。"});
  const trimmed=text.trim();
  if(writingWordCount(text)>=3 && trimmed && !/[.!?。！？][”’"')\]]*$/u.test(trimmed))hints.push({id:"ending",label:"核对最后一句",excerpt:trimmed.slice(-60),suggestion:"如果末尾是一句完整的话，可核对句末标点；标题、署名等请按实际格式判断。"});
  return { words:writingWordCount(text),hints,selfChecks:checklist===undefined?null:checklist.filter(Boolean).length,unchecked:checklist===undefined?null:checklist.flatMap((value,index)=>value?[]:[index]) };
}
export function writingVersions(records: readonly SkillRecord[], taskId: string, now = Date.now()) {
  if(!Number.isFinite(now))throw Error("写作版本时间无法识别。");
  return [...new Map(records.filter(record=>record.kind==="writing"&&record.taskId===taskId&&record.text?.trim()&&Date.parse(record.at)<=now).map(record=>[record.id,record])).values()]
    .sort((a,b)=>Date.parse(b.at)-Date.parse(a.at)||Number(b.assisted)-Number(a.assisted)||(a.contentChecklist?.filter(Boolean).length??0)-(b.contentChecklist?.filter(Boolean).length??0)||(a.id===b.id?0:a.id>b.id?-1:1));
}
