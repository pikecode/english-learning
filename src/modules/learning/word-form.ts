import content from "./word-form-content.json";
import { latestSkillRecords, type SkillRecord } from "./skills";
export const wordFormTasks = content.tasks;
export const wordFormCategories = [
  { id: "number", label: "名词复数" },
  { id: "pronoun", label: "代词形式" },
  { id: "building", label: "词性变化" },
  { id: "comparison", label: "比较表达" },
  { id: "verb", label: "动词形式" },
] as const;
export function wordFormCategoryProgress(records: readonly SkillRecord[]) {
  const latest = latestSkillRecords(records, "word-form");
  return wordFormCategories.map(category => {
    const tasks = wordFormTasks.filter(task => task.category === category.id);
    const attempted = tasks.filter(task => latest.has(task.id)).length;
    const unassistedCorrect = tasks.filter(task => {
      const record = latest.get(task.id);
      return record?.correct === true && !record.assisted;
    }).length;
    return { ...category, total: tasks.length, attempted, unassistedCorrect, unattempted: tasks.length - attempted, toPractise: attempted - unassistedCorrect };
  });
}
export function wordFormProgress(records: readonly SkillRecord[]) {
  return wordFormCategoryProgress(records).reduce((total, category) => ({
    total: total.total + category.total,
    attempted: total.attempted + category.attempted,
    unassistedCorrect: total.unassistedCorrect + category.unassistedCorrect,
  }), { total: 0, attempted: 0, unassistedCorrect: 0 });
}

export function nextWordFormTask(records: readonly SkillRecord[], now = Date.now()) {
  const latest = latestSkillRecords(records, "word-form");
  const oldest = (indices: number[]) => indices.reduce((previous, index) =>
    Date.parse(latest.get(wordFormTasks[index].id)!.at) < Date.parse(latest.get(wordFormTasks[previous].id)!.at) ? index : previous,
  );
  const due = wordFormTasks.flatMap((task, index) => {
    const record = latest.get(task.id);
    return record && (record.correct !== true || record.assisted) && now - Date.parse(record.at) >= 86400000 ? [index] : [];
  });
  if (due.length) return { index: oldest(due), reason: "上次这题还需巩固，隔一段时间再独立试试。" };
  const unseen = wordFormTasks.findIndex(task => !latest.has(task.id));
  if (unseen !== -1) return { index: unseen, reason: "新的小目标：试着把这个词用进句子。" };
  return { index: oldest(wordFormTasks.map((_, index) => index)), reason: "换一道练过的题，看看现在能否独立完成。" };
}

export function wordFormContextProgress(records: readonly SkillRecord[]) {
  const latest = latestSkillRecords(records, "word-form");
  const tasks = wordFormTasks.filter(task => task.stage === "context-check");
  return { total: tasks.length, attempted: tasks.filter(task => latest.has(task.id)).length, unassistedCorrect: tasks.filter(task => { const record = latest.get(task.id); return record?.correct === true && !record.assisted; }).length };
}
