import content from "./cloze-content.json";
import { matchesEnglishAnswer } from "./answers";
import { nextSkillTaskIndex, latestSkillRecords, type SkillRecord } from "./skills";
export const clozeTexts = content.texts;
export const clozeTasks = clozeTexts.flatMap(text => text.blanks.map(blank => ({ ...blank, textId: text.id })));
export type ClozeBlank = typeof clozeTexts[number]["blanks"][number];
export function clozeMatches(blank: ClozeBlank, answer: string): boolean {
  return matchesEnglishAnswer(answer, blank.answers) || Boolean(blank.initial && matchesEnglishAnswer(blank.initial + answer.trim(), blank.answers));
}
export function completedClozeSentence(text: typeof clozeTexts[number], index: number): string {
  return text.sentences[index].en.replace(/\{\{([^}]+)\}\}/g, (_, id) => text.blanks.find(blank => blank.id === id)!.modelAnswer);
}
export function clozeProgress(records: readonly SkillRecord[]) {
  const latest = latestSkillRecords(records, "cloze");
  const attempted = clozeTasks.filter(task => latest.has(task.id));
  return { total: clozeTasks.length, attempted: attempted.length, unassistedCorrect: attempted.filter(task => { const record = latest.get(task.id)!; return record.correct === true && !record.assisted; }).length };
}

export function clozeRecommendation(records: readonly SkillRecord[], now = Date.now()) {
  const latest = latestSkillRecords(records, "cloze");
  const due = clozeTasks.flatMap((task, index) => {
    const record = latest.get(task.id);
    return record && (record.correct !== true || record.assisted) && now - Date.parse(record.at) >= 86400000 ? [index] : [];
  });
  if (due.length) {
    const index = due.reduce((previous, candidate) => Date.parse(latest.get(clozeTasks[candidate].id)!.at) < Date.parse(latest.get(clozeTasks[previous].id)!.at) ? candidate : previous);
    return { index, dueCount: due.length, reason: "这篇有到期的薄弱词，再读整篇独立试试。" };
  }
  const index = nextSkillTaskIndex(records, "cloze", clozeTasks);
  return { index, dueCount: 0, reason: latest.has(clozeTasks[index].id) ? "换一篇练过的短文，重新检查词语的用法。" : "继续一篇新的语篇词汇练习。" };
}
