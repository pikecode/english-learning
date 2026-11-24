import type { Question } from "./content";
import type { State } from "./progress";
import { validQuestionMeanings } from "./question-support";

export interface QuestionVersion {
  lessonId: string;
  lessonTitle: string;
  question: Question;
}
// Question number, version ID, selection (null means skipped), help, page time.
export type QuestionResponse = [number, string, number | null, 0 | 1, number | null];
export type QuestionDraft = [number, number | null, 0 | 1, number | null];
export function validQuestionDrafts(questions: Question[], value: unknown, index: number, submitted: boolean, choice: number | null, score: number, usedHint: boolean): value is QuestionDraft[] | undefined {
  if (value === undefined) return true;
  const answered = index + Number(submitted);
  if (!Array.isArray(value) || value.length > answered || score > answered) return false;
  let previous = -1, right = 0, helped = false;
  for (const row of value) {
    if (!Array.isArray(row) || row.length !== 4) return false;
    const [at, selected, help, elapsed] = row;
    if (!Number.isInteger(at) || at <= previous || at >= answered || at >= questions.length) return false;
    if (selected !== null && (!Number.isInteger(selected) || selected < 0 || selected >= questions[at].choices.length)) return false;
    if (help !== 0 && help !== 1) return false;
    if (elapsed !== null && (!Number.isInteger(elapsed) || elapsed < 0 || elapsed > 3600000)) return false;
    if (at === index && submitted && selected !== choice) return false;
    right += Number(selected === questions[at].answer); helped ||= help === 1; previous = at;
  }
  return right <= score && value.length - right <= answered - score && (!helped || usedHint) &&
    !(submitted && value.length === answered && helped !== usedHint);
}
const object = (value: unknown): value is Record<string, unknown> => Boolean(value) && typeof value === "object" && !Array.isArray(value);
const text = (value: unknown, limit: number) => typeof value === "string" && value.trim().length > 0 && value.length <= limit;
const boundedString = (value: unknown, limit: number) => typeof value === "string" && value.length <= limit;
function validVersion(value: unknown): value is QuestionVersion {
  if (!object(value) || !text(value.lessonId, 128) || !text(value.lessonTitle, 256) || !object(value.question)) return false;
  if (Object.keys(value).some(key => !["lessonId", "lessonTitle", "question"].includes(key))) return false;
  const q = value.question;
  if (Object.keys(q).some(key => !["prompt", "translation", "choices", "answer", "explanation", "hint", "wordMeanings"].includes(key))) return false;
  return text(q.prompt, 2048) && boundedString(q.explanation, 2048) && boundedString(q.hint, 1024) &&
    (q.translation === undefined || boundedString(q.translation, 2048)) &&
    Array.isArray(q.choices) && q.choices.length >= 2 && q.choices.length <= 8 && q.choices.every(choice => text(choice, 1024)) &&
    Number.isInteger(q.answer) && Number(q.answer) >= 0 && Number(q.answer) < q.choices.length &&
    validQuestionMeanings(String(q.prompt), q.wordMeanings);
}
function canonical(version: QuestionVersion) {
  const q = version.question;
  return JSON.stringify([version.lessonId, version.lessonTitle, q.prompt, q.translation ?? null, q.choices, q.answer, q.explanation, q.hint,
    q.wordMeanings === undefined ? null : Object.entries(q.wordMeanings).sort(([a], [b]) => a < b ? -1 : a > b ? 1 : 0)]);
}
export function questionVersionId(version: QuestionVersion) {
  // Content locator only, not a cryptographic signature. Conflicting payloads
  // are also compared before reuse; a collision must never replace a version.
  let first = 0x811c9dc5, second = 0x9e3779b9;
  for (const char of canonical(version)) {
    const code = char.codePointAt(0)!;
    first = Math.imul(first ^ code, 0x01000193);
    second = Math.imul(second ^ code, 0x85ebca6b);
  }
  return `q1-${(first >>> 0).toString(16).padStart(8, "0")}${(second >>> 0).toString(16).padStart(8, "0")}`;
}
export function createQuestionVersion(lessonId: string, lessonTitle: string, question: Question): QuestionVersion {
  const version = { lessonId, lessonTitle, question: {
    prompt: question.prompt, choices: [...question.choices], answer: question.answer,
    explanation: question.explanation, hint: question.hint,
    ...(question.translation === undefined ? {} : { translation: question.translation }),
    ...(question.wordMeanings === undefined ? {} : { wordMeanings: { ...question.wordMeanings } }),
  } };
  if (!validVersion(version)) throw new Error("题目版本无法识别，原始记录未修改。");
  return version;
}
export function withQuestionVersions(state: State, versions: QuestionVersion[]): State {
  if (!versions.length) return state;
  const dictionary = { ...state.questionVersions };
  for (const version of versions) {
    if (!validVersion(version)) throw new Error("题目版本无法识别，原始记录未修改。");
    const id = questionVersionId(version), old = dictionary[id];
    if (old && canonical(old) !== canonical(version)) throw new Error("题目版本标识冲突，请先核对备份。");
    dictionary[id] = old ?? version;
  }
  return { ...state, questionVersions: dictionary };
}
export function validQuestionEvidence(state: State): boolean {
  const dictionary = state.questionVersions;
  if (dictionary !== undefined) {
    if (!object(dictionary)) return false;
    for (const [id, version] of Object.entries(dictionary)) {
      if (!/^q1-[0-9a-f]{16}$/.test(id) || !validVersion(version) || questionVersionId(version) !== id) return false;
    }
  }
  for (const attempt of state.attempts) {
    if (attempt.responses === undefined) continue;
    if (!Array.isArray(attempt.responses) || !attempt.responses.length || attempt.responses.length > Math.min(6, attempt.total)) return false;
    let previous = -1, right = 0, helped = false;
    for (const response of attempt.responses) {
      if (!Array.isArray(response) || response.length !== 5) return false;
      const [index, id, choice, help, elapsed] = response;
      if (!Number.isInteger(index) || index <= previous || index >= attempt.total || typeof id !== "string") return false;
      const version = dictionary?.[id];
      if (!version || version.lessonId !== attempt.lessonId) return false;
      if (choice !== null && (!Number.isInteger(choice) || choice < 0 || choice >= version.question.choices.length)) return false;
      if (help !== 0 && help !== 1) return false;
      if (elapsed !== null && (!Number.isInteger(elapsed) || elapsed < 0 || elapsed > 3600000)) return false;
      right += Number(choice === version.question.answer); helped ||= help === 1; previous = index;
    }
    if (right > attempt.correct || attempt.responses.length - right > attempt.total - attempt.correct || (helped && !attempt.hinted)) return false;
    if (attempt.responses.length === attempt.total && helped !== attempt.hinted) return false;
  }
  return true;
}
