import content from "./reading-text-content.json";
import { nextSkillTaskIndex, latestSkillRecords, type SkillRecord } from "./skills";

export const readingSkillLabels = {
  detail: "定位信息",
  "main-idea": "概括主旨",
  reference: "理解指代",
  vocabulary: "根据语境猜词",
  inference: "根据依据推断",
  integration: "整合多条信息",
};
export type ReadingSkill = keyof typeof readingSkillLabels;
export interface ReadingTask {
  id: string;
  question: string;
  choices: string[];
  answer: number;
  explanation: string;
  success: string;
  skill?: ReadingSkill;
  textId?: string;
  translation?: string;
  choiceTranslations?: string[];
  evidence?: number[];
}
export interface ReadingText {
  id: string;
  title: string;
  titleTranslation: string;
  genre: "story" | "report" | "notice" | "poster" | "map";
  routeMap?: ReadingRouteMap;
  sentences: { en: string; zh: string; chunks: { en: string; zh: string }[] }[];
  glossary: { en: string; zh: string }[];
  questions: (ReadingTask & { skill: ReadingSkill; translation: string; choiceTranslations: string[]; evidence: number[] })[];
}
export interface ReadingRouteMap {
  diagram: {
    kind: string;
    notToScale: boolean;
    nodes: { id: string; label: string; x: number; y: number }[];
    edges: { id: string; from: string; to: string; minutes: number; evidenceSentence: number }[];
    closures: { edgeId: string; fromTime: string; evidenceSentence: number }[];
  };
  places: { nodeId: string; opens: string; closes: string; lastEntry?: string; evidenceSentence: number }[];
  noteSentences: number[];
}
export const readingTexts = content.texts as ReadingText[];
export const textReadingTasks: ReadingTask[] = readingTexts.flatMap(text => text.questions.map(question => ({ ...question, textId: text.id })));

export function readingRecommendation(records: readonly SkillRecord[], tasks: readonly ReadingTask[], now = Date.now()) {
  const latest = latestSkillRecords(records, "reading");
  const due = tasks.flatMap((task, index) => {
    const record = latest.get(task.id);
    return record && (record.correct !== true || record.assisted) && now - Date.parse(record.at) >= 86400000 ? [index] : [];
  });
  if (due.length) {
    const index = due.reduce((previous, candidate) => Date.parse(latest.get(tasks[candidate].id)!.at) < Date.parse(latest.get(tasks[previous].id)!.at) ? candidate : previous);
    return { index, dueCount: due.length, reason: "上次这题还需巩固，隔一段时间再独立读一遍。" };
  }
  const index = nextSkillTaskIndex(records, "reading", tasks);
  return { index, dueCount: 0, reason: tasks[index] && latest.has(tasks[index].id) ? "再读一道练过的题，看看能否独立找到依据。" : "继续一个新的阅读小目标。" };
}
export function nextReadingTaskIndex(records: readonly SkillRecord[], tasks: readonly ReadingTask[], now = Date.now()): number {
  return readingRecommendation(records, tasks, now).index;
}
export function readingProgress(records: readonly SkillRecord[], tasks: readonly ReadingTask[]) {
  const latest = latestSkillRecords(records, "reading");
  return (Object.keys(readingSkillLabels) as ReadingSkill[]).map(skill => {
    const matching = tasks.filter(task => (task.skill ?? "detail") === skill);
    const attempted = matching.filter(task => latest.has(task.id));
    return {
      skill, label: readingSkillLabels[skill], total: matching.length,
      attempted: attempted.length,
      unassistedCorrect: attempted.filter(task => { const record = latest.get(task.id)!; return record.correct === true && !record.assisted; }).length,
    };
  }).filter(item => item.total > 0);
}
