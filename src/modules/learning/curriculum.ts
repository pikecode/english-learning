import { lessons, type Lesson } from "./content";
import type { State } from "./progress";
export const diagnosticLessonIds = [
  "noun-number",
  "present-simple",
  "past-simple",
  "comparatives",
  "present-perfect",
  "reported-order",
];
export const diagnosticLessons = diagnosticLessonIds.map((id) =>
  lessons.find((lesson) => lesson.id === id)!,
);
export const curriculumDomains = [
  ...new Set(lessons.map((lesson) => lesson.domain ?? "其他")),
];
export function prerequisiteLesson(target: Lesson, state: State, provisionallyKnown: ReadonlySet<string> = new Set()): Lesson {
  let current = target;
  const visited = new Set<string>();
  while (!visited.has(current.id)) {
    visited.add(current.id);
    const missingId = current.prerequisites?.find(
      (id) => (state.progress[id]?.level ?? 0) < 1 && !provisionallyKnown.has(id),
    );
    const missing = lessons.find((lesson) => lesson.id === missingId);
    if (!missing) return current;
    current = missing;
  }
  return current;
}
export function provisionalGrammarKnowledge(state: State, now: number): ReadonlySet<string> {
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
  return new Set([...latestDiagnosis].filter(([id, value]) => value.passed && lessons.some(lesson => lesson.id === id) && !state.attempts.some(attempt => attempt.lessonId === id && attempt.mode !== "diagnostic" && Date.parse(attempt.at) >= value.at && Date.parse(attempt.at) <= now && (attempt.correct !== attempt.total || attempt.hinted))).map(([id]) => id));
}
export function recommendedLesson(state: State, now: number): Lesson {
  const due = lessons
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
  if (due[0]) return due[0];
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
  const weak = lessons.find(
    (lesson) =>
      latestDiagnosis.get(lesson.id)?.passed === false &&
      (state.progress[lesson.id]?.level ?? 0) < 1,
  );
  const provisionallyKnown = provisionalGrammarKnowledge(state, now);
  const target =
    weak ??
    lessons.find((lesson) => (state.progress[lesson.id]?.level ?? 0) < 1 && !provisionallyKnown.has(lesson.id)) ??
    lessons[0];
  return prerequisiteLesson(target, state, provisionallyKnown);
}

export function lessonQuestions(
  lesson: Lesson,
  mode: "practice" | "review",
  state: State,
) {
  if (mode === "practice") return lesson.practice;
  const rounds = state.attempts.filter(
    (attempt) => attempt.lessonId === lesson.id && attempt.mode === "review",
  ).length;
  const offset = (rounds * 2) % lesson.review.length;
  return [
    lesson.review[offset],
    lesson.review[(offset + 1) % lesson.review.length],
  ];
}

export function recommendedGrammarTask(state: State, now: number) {
  const lesson = recommendedLesson(state, now);
  const due = state.progress[lesson.id]?.due;
  const mode: "review" | "practice" = due && Date.parse(due) <= now ? "review" : "practice";
  return { lesson, mode };
}
