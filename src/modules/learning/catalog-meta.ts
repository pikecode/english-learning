import meta from "./catalog-meta.json";
import type { State } from "./progress";
import { latestSkillRecords, nextSkillTaskIndex, type SkillRecord } from "./skills";

export interface LessonMeta {
  id: string;
  title: string;
  goal: string;
  prerequisites: string[];
}

export const lessonMeta = meta.lessons as readonly LessonMeta[];
export const passageMeta = meta.passages as readonly { id: string; sentenceCount: number }[];
export const listeningTaskMeta = meta.listeningTaskIds.map((id) => ({ id }));
export const readingTaskMeta = meta.readingTaskIds.map((id) => ({ id }));
export const writingTaskMeta = meta.writingTaskIds.map((id) => ({ id }));
export const clozeTextMeta = meta.clozeTexts as readonly { id: string; blankIds: string[] }[];
export const clozeTaskMeta = clozeTextMeta.flatMap((t) => t.blankIds.map((id) => ({ id, textId: t.id })));
export const wordFormTaskMeta = meta.wordFormTaskIds.map((id) => ({ id }));
export const shortAnswerTaskMeta = meta.shortAnswerTasks as readonly { id: string; questionIds: string[] }[];
export const oralResponseTaskMeta = meta.oralResponseTaskIds.map((id) => ({ id }));
export const sentenceTaskMeta = meta.sentenceTasks as readonly { id: string; goalLabel: string }[];

const diagnosticLessonIds = [
  "noun-number",
  "present-simple",
  "past-simple",
  "comparatives",
  "present-perfect",
  "reported-order",
];

function prerequisiteLessonMeta(
  target: LessonMeta,
  state: State,
  provisionallyKnown: ReadonlySet<string> = new Set(),
): LessonMeta {
  let current = target;
  const visited = new Set<string>();
  while (!visited.has(current.id)) {
    visited.add(current.id);
    const missingId = current.prerequisites.find(
      (id) => (state.progress[id]?.level ?? 0) < 1 && !provisionallyKnown.has(id),
    );
    const missing = lessonMeta.find((lesson) => lesson.id === missingId);
    if (!missing) return current;
    current = missing;
  }
  return current;
}

function provisionalGrammarKnowledgeMeta(state: State, now: number): ReadonlySet<string> {
  const latestDiagnosis = new Map<string, { at: number; passed: boolean }>();
  for (const attempt of state.attempts) {
    if (attempt.mode !== "diagnostic" || !diagnosticLessonIds.includes(attempt.lessonId)) continue;
    const at = Date.parse(attempt.at);
    if (!Number.isFinite(at) || at > now) continue;
    const passed = attempt.correct === attempt.total && !attempt.hinted;
    const previous = latestDiagnosis.get(attempt.lessonId);
    if (!previous || at > previous.at) latestDiagnosis.set(attempt.lessonId, { at, passed });
    else if (at === previous.at && !passed) latestDiagnosis.set(attempt.lessonId, { at, passed: false });
  }
  return new Set(
    [...latestDiagnosis]
      .filter(
        ([id, value]) =>
          value.passed &&
          lessonMeta.some((lesson) => lesson.id === id) &&
          !state.attempts.some(
            (attempt) =>
              attempt.lessonId === id &&
              attempt.mode !== "diagnostic" &&
              Date.parse(attempt.at) >= value.at &&
              Date.parse(attempt.at) <= now &&
              (attempt.correct !== attempt.total || attempt.hinted),
          ),
      )
      .map(([id]) => id),
  );
}

export function recommendedGrammarMetaTask(state: State, now: number) {
  const due = lessonMeta
    .filter(
      (lesson) =>
        state.progress[lesson.id]?.due &&
        Date.parse(state.progress[lesson.id].due!) <= now,
    )
    .sort(
      (a, b) =>
        Date.parse(state.progress[a.id].due!) -
        Date.parse(state.progress[b.id].due!),
    );
  let lesson: LessonMeta;
  if (due[0]) {
    lesson = due[0];
  } else {
    const latestDiagnosis = new Map<string, { at: number; passed: boolean }>();
    for (const attempt of state.attempts) {
      if (attempt.mode !== "diagnostic") continue;
      const at = Date.parse(attempt.at);
      if (!Number.isFinite(at) || at > now) continue;
      const passed = attempt.correct === attempt.total && !attempt.hinted;
      const previous = latestDiagnosis.get(attempt.lessonId);
      if (!previous || at > previous.at) latestDiagnosis.set(attempt.lessonId, { at, passed });
      else if (at === previous.at && !passed) latestDiagnosis.set(attempt.lessonId, { at, passed: false });
    }
    const weak = lessonMeta.find(
      (item) =>
        latestDiagnosis.get(item.id)?.passed === false &&
        (state.progress[item.id]?.level ?? 0) < 1,
    );
    const provisionallyKnown = provisionalGrammarKnowledgeMeta(state, now);
    const target =
      weak ??
      lessonMeta.find(
        (item) => (state.progress[item.id]?.level ?? 0) < 1 && !provisionallyKnown.has(item.id),
      ) ??
      lessonMeta[0];
    lesson = prerequisiteLessonMeta(target, state, provisionallyKnown);
  }
  const lessonDue = state.progress[lesson.id]?.due;
  const mode: "review" | "practice" =
    lessonDue && Date.parse(lessonDue) <= now ? "review" : "practice";
  return { lesson, mode };
}

export function readingMetaRecommendation(records: readonly SkillRecord[], now = Date.now()) {
  const latest = latestSkillRecords(records, "reading");
  const due = readingTaskMeta.flatMap((task, index) => {
    const record = latest.get(task.id);
    return record && (record.correct !== true || record.assisted) && now - Date.parse(record.at) >= 86400000 ? [index] : [];
  });
  if (due.length) {
    const index = due.reduce((previous, candidate) =>
      Date.parse(latest.get(readingTaskMeta[candidate].id)!.at) < Date.parse(latest.get(readingTaskMeta[previous].id)!.at) ? candidate : previous,
    );
    return { index, dueCount: due.length, reason: "上次这题还需巩固，隔一段时间再独立读一遍。" };
  }
  const index = nextSkillTaskIndex(records, "reading", readingTaskMeta);
  return { index, dueCount: 0, reason: readingTaskMeta[index] && latest.has(readingTaskMeta[index].id) ? "再读一道练过的题，看看能否独立找到依据。" : "继续一个新的阅读小目标。" };
}

export function listeningMetaRecommendation(records: readonly SkillRecord[], now = Date.now()) {
  const latest = latestSkillRecords(records, "listening");
  const due = listeningTaskMeta.flatMap((task, index) => {
    const record = latest.get(task.id);
    return record && (record.correct !== true || record.assisted) && now - Date.parse(record.at) >= 86400000 ? [index] : [];
  });
  if (due.length) {
    const index = due.reduce((previous, candidate) =>
      Date.parse(latest.get(listeningTaskMeta[candidate].id)!.at) < Date.parse(latest.get(listeningTaskMeta[previous].id)!.at) ? candidate : previous,
    );
    return { index, dueCount: due.length, reason: "上次这项还需巩固，隔一段时间再独立听一遍。通知会整段重听。" };
  }
  const index = nextSkillTaskIndex(records, "listening", listeningTaskMeta);
  return { index, dueCount: 0, reason: listeningTaskMeta[index] && latest.has(listeningTaskMeta[index].id) ? "换一项练过的听记，看看现在能否独立记住。" : "继续一个新的听记小目标。" };
}

export function clozeMetaRecommendation(records: readonly SkillRecord[], now = Date.now()) {
  const latest = latestSkillRecords(records, "cloze");
  const due = clozeTaskMeta.flatMap((task, index) => {
    const record = latest.get(task.id);
    return record && (record.correct !== true || record.assisted) && now - Date.parse(record.at) >= 86400000 ? [index] : [];
  });
  if (due.length) {
    const index = due.reduce((previous, candidate) =>
      Date.parse(latest.get(clozeTaskMeta[candidate].id)!.at) < Date.parse(latest.get(clozeTaskMeta[previous].id)!.at) ? candidate : previous,
    );
    return { index, dueCount: due.length, reason: "这篇有到期的薄弱词，再读整篇独立试试。" };
  }
  const index = nextSkillTaskIndex(records, "cloze", clozeTaskMeta);
  return { index, dueCount: 0, reason: latest.has(clozeTaskMeta[index].id) ? "换一篇练过的短文，重新检查词语的用法。" : "继续一篇新的语篇词汇练习。" };
}

export function nextWordFormMetaTask(records: readonly SkillRecord[], now = Date.now()) {
  const latest = latestSkillRecords(records, "word-form");
  const oldest = (indices: number[]) =>
    indices.reduce((previous, index) =>
      Date.parse(latest.get(wordFormTaskMeta[index].id)!.at) < Date.parse(latest.get(wordFormTaskMeta[previous].id)!.at) ? index : previous,
    );
  const due = wordFormTaskMeta.flatMap((task, index) => {
    const record = latest.get(task.id);
    return record && (record.correct !== true || record.assisted) && now - Date.parse(record.at) >= 86400000 ? [index] : [];
  });
  if (due.length) return { index: oldest(due), reason: "上次这题还需巩固，隔一段时间再独立试试。" };
  const unseen = wordFormTaskMeta.findIndex((task) => !latest.has(task.id));
  if (unseen !== -1) return { index: unseen, reason: "新的小目标：试着把这个词用进句子。" };
  return { index: oldest(wordFormTaskMeta.map((_, index) => index)), reason: "换一道练过的题，看看现在能否独立完成。" };
}
