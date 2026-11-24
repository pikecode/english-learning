import { validQuestionEvidence, type QuestionVersion, type QuestionResponse } from "./question-evidence";
import { validReviewConfidence, type ReviewConfidence } from "./grammar-confidence";
export interface Attempt {
  id: string;
  lessonId: string;
  mode: "diagnostic" | "practice" | "review";
  at: string;
  correct: number;
  total: number;
  hinted: boolean;
  responses?: QuestionResponse[];
}
export interface Progress {
  level: number;
  due: string | null;
}
export interface State {
  version: 1;
  attempts: Attempt[];
  progress: Record<string, Progress>;
  questionVersions?: Record<string, QuestionVersion>;
  reviewConfidence?: ReviewConfidence[];
}
export const emptyState: State = { version: 1, attempts: [], progress: {} };
export class StaleAttemptError extends Error {
  constructor() { super("已有较新的专项结果，本次记录时间较早。请返回学习地图重新进入练习，当前选择尚未保存。"); }
}
export function assertAttemptNotBackdated(state: State, attempt: Attempt) {
  if (attempt.mode === "diagnostic") return;
  const at = Date.parse(attempt.at);
  if (state.attempts.some(previous => previous.lessonId === attempt.lessonId && previous.mode !== "diagnostic" && Date.parse(previous.at) > at)) throw new StaleAttemptError();
}
export function readState(raw: string | null): State {
  if (!raw) return emptyState;
  try {
    const value = JSON.parse(raw) as State;
    if (
      value.version !== 1 ||
      !Array.isArray(value.attempts) ||
      !value.progress ||
      typeof value.progress !== "object"
    )
      return emptyState;
    const validAttempts = value.attempts.every(
      (a) =>
        a &&
        typeof a.id === "string" &&
        typeof a.lessonId === "string" &&
        ["diagnostic", "practice", "review"].includes(a.mode) &&
        Number.isFinite(Date.parse(a.at)) &&
        Number.isInteger(a.total) &&
        a.total > 0 &&
        Number.isInteger(a.correct) &&
        a.correct >= 0 &&
        a.correct <= a.total &&
        typeof a.hinted === "boolean",
    );
    const validProgress = Object.values(value.progress).every(
      (p) =>
        p &&
        Number.isInteger(p.level) &&
        p.level >= 0 &&
        p.level <= 3 &&
        (p.due === null || Number.isFinite(Date.parse(p.due))),
    );
    return validAttempts && validProgress && validQuestionEvidence(value) && validReviewConfidence(value) ? value : emptyState;
  } catch {
    return emptyState;
  }
}
export function recordAttempt(state: State, attempt: Attempt): State {
  const existing = state.attempts.find(a => a.id === attempt.id);
  if (existing && attemptFact(existing) !== attemptFact(attempt)) throw new Error("专项练习记录标识冲突，请先导出备份核对。");
  if (existing) return state;
  if (attempt.responses !== undefined && !validQuestionEvidence({ ...state, attempts: [attempt] })) throw new Error("逐题记录与专项结果不一致，原始记录未修改。");
  assertAttemptNotBackdated(state, attempt);
  const attempts = [...state.attempts, attempt];
  if (attempt.mode === "diagnostic") return { ...state, attempts };
  const previous = state.progress[attempt.lessonId];
  const passed = attempt.correct === attempt.total && !attempt.hinted;
  const at = Date.parse(attempt.at);
  let level = passed ? 1 : 0;
  if (previous && passed) {
    const due = previous.due ? Date.parse(previous.due) : Infinity;
    level =
      attempt.mode === "review" && at >= due
        ? Math.min(previous.level + 1, 3)
        : previous.level;
  }
  const days = [1, 1, 3, 7][level];
  const due =
    previous && passed && level === previous.level
      ? previous.due
      : new Date(at + days * 86400000).toISOString();
  return {
    ...state,
    version: 1,
    attempts,
    progress: { ...state.progress, [attempt.lessonId]: { level, due } },
  };
}

export const attemptFact = (attempt: Attempt) => JSON.stringify([attempt.id, attempt.lessonId, attempt.mode, attempt.at, attempt.correct, attempt.total, attempt.hinted, attempt.responses]);
export function readStateStrict(raw: string | null): State {
  if (raw === null) return { version: 1, attempts: [], progress: {} };
  const fail = () => { throw new Error("专项记录格式无法识别，请先导出备份核对。"); };
  let value: State;
  try { value = JSON.parse(raw); } catch { return fail(); }
  if (!value || value.version !== 1 || !Array.isArray(value.attempts) || !value.progress || typeof value.progress !== "object" || Array.isArray(value.progress)) return fail();
  const ids = new Map<string, string>();
  for (const attempt of value.attempts) {
    if (!attempt || typeof attempt.id !== "string" || !attempt.id || typeof attempt.lessonId !== "string" || !attempt.lessonId ||
      !["diagnostic", "practice", "review"].includes(attempt.mode) || typeof attempt.at !== "string" || !Number.isFinite(Date.parse(attempt.at)) ||
      !Number.isInteger(attempt.total) || attempt.total <= 0 || !Number.isInteger(attempt.correct) || attempt.correct < 0 || attempt.correct > attempt.total || typeof attempt.hinted !== "boolean") return fail();
    const fact = attemptFact(attempt);
    if (ids.has(attempt.id) && ids.get(attempt.id) !== fact) return fail();
    ids.set(attempt.id, fact);
  }
  for (const progress of Object.values(value.progress)) {
    if (!progress || typeof progress !== "object" || Array.isArray(progress) || !Number.isInteger(progress.level) || progress.level < 0 || progress.level > 3 ||
      (progress.due !== null && (typeof progress.due !== "string" || !Number.isFinite(Date.parse(progress.due))))) return fail();
  }
  if (!validQuestionEvidence(value) || !validReviewConfidence(value)) return fail();
  return value;
}
