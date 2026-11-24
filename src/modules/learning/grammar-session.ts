import { lessons, type Lesson, type Question } from "./content";
import type { Attempt } from "./progress";
import { validQuestionMeanings } from "./question-support";
import { validQuestionDrafts, type QuestionDraft } from "./question-evidence";
export interface GrammarSession {
  id: string;
  mode: Attempt["mode"];
  lesson: Lesson;
  questions: Question[];
  sourceLessonIds: string[];
}
export interface GrammarCursor {
  version: 1;
  session: GrammarSession;
  index: number;
  choice: number | null;
  submitted: boolean;
  hinted: boolean;
  usedHint: boolean;
  score: number;
  finished: boolean;
  answers?: QuestionDraft[];
  currentHelp?: boolean | null;
}
export function readGrammarCursor(raw: string | null): GrammarCursor | null {
  try {
    const value = JSON.parse(raw ?? "null") as GrammarCursor | null;
    if (
      !value ||
      value.version !== 1 ||
      !value.session ||
      typeof value.session.id !== "string" ||
      !["diagnostic", "practice", "review"].includes(value.session.mode)
    )
      return null;
    const session = value.session;
    const lesson = lessons.find((item) => item.id === session.lesson?.id);
    if (
      !lesson ||
      !Array.isArray(session.questions) ||
      !session.questions.length ||
      session.questions.length > 6 ||
      !Array.isArray(session.sourceLessonIds) ||
      session.sourceLessonIds.length !== session.questions.length ||
      !session.sourceLessonIds.every((id) =>
        lessons.some((item) => item.id === id),
      )
    )
      return null;
    const validQuestions = session.questions.every(
      (question) =>
        question &&
        typeof question.prompt === "string" &&
        typeof question.explanation === "string" &&
        typeof question.hint === "string" &&
        validQuestionMeanings(question.prompt, question.wordMeanings) &&
        (question.translation === undefined ||
          typeof question.translation === "string") &&
        Array.isArray(question.choices) &&
        question.choices.length >= 2 &&
        question.choices.every((choice) => typeof choice === "string") &&
        Number.isInteger(question.answer) &&
        question.answer >= 0 &&
        question.answer < question.choices.length,
    );
    if (
      !validQuestions ||
      !Number.isInteger(value.index) ||
      value.index < 0 ||
      value.index >= session.questions.length ||
      !Number.isInteger(value.score) ||
      value.score < 0 ||
      value.score > session.questions.length ||
      ![value.submitted, value.hinted, value.usedHint, value.finished].every(
        (item) => typeof item === "boolean",
      )
    )
      return null;
    if (
      value.choice !== null &&
      (!Number.isInteger(value.choice) ||
        value.choice < 0 ||
        value.choice >= session.questions[value.index].choices.length)
    )
      return null;
    if (!validQuestionDrafts(session.questions, value.answers, value.index, value.submitted, value.choice, value.score, value.usedHint)) return null;
    if (value.currentHelp !== undefined && value.currentHelp !== null && typeof value.currentHelp !== "boolean") return null;
    if ((value.currentHelp === true && !value.usedHint) || (value.hinted && value.currentHelp === false)) return null;
    if (value.submitted && typeof value.currentHelp === "boolean" && value.answers?.some(row => row[0] === value.index && Boolean(row[2]) !== value.currentHelp)) return null;
    return { ...value, session: { ...session, lesson } };
  } catch {
    return null;
  }
}

export function readGrammarCursorStrict(raw: string | null): GrammarCursor | null {
  if (raw === null) return null;
  const cursor = readGrammarCursor(raw);
  if (!cursor || !cursor.session.id) throw new Error("专项断点格式无法识别，请先导出备份核对。");
  return cursor;
}
export function prepareGrammarCursorWrite(raw: string | null, expected: string | null, next: GrammarCursor): string {
  readGrammarCursorStrict(raw);
  const result = JSON.stringify(next);
  readGrammarCursorStrict(result);
  if (raw !== expected) throw new Error("专项断点已在另一页更新，本页未覆盖。请返回学习地图，继续最新专项。");
  return result;
}
