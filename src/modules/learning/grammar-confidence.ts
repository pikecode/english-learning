import type { State } from "./progress";

// Retrospective self-report, deliberately separate from immutable answer facts.
export type ReviewConfidence = [id: string, at: string, attemptId: string, index: number, value: 0 | 1 | 2];
export const confidenceLabels = ["主要靠猜", "不太确定", "有把握"] as const;
export const confidenceFact = (event: ReviewConfidence) => JSON.stringify(event);
export function validReviewConfidence(state: State): boolean {
  if (state.reviewConfidence === undefined) return true;
  if (!Array.isArray(state.reviewConfidence)) return false;
  const attempts = new Map(state.attempts.map(attempt => [attempt.id, attempt]));
  const ids = new Map<string, string>();
  for (const event of state.reviewConfidence) {
    if (!Array.isArray(event) || event.length !== 5 ||
      typeof event[0] !== "string" || !event[0] || event[0].length > 128 ||
      typeof event[1] !== "string" || !Number.isFinite(Date.parse(event[1])) ||
      typeof event[2] !== "string" || !event[2] || event[2].length > 128 ||
      !Number.isInteger(event[3]) || event[3] < 0 || ![0, 1, 2].includes(event[4])) return false;
    const response = attempts.get(event[2])?.responses?.find(row => row[0] === event[3]);
    if (!response || response[2] === null) return false;
    const fact = confidenceFact(event);
    if (ids.has(event[0]) && ids.get(event[0]) !== fact) return false;
    ids.set(event[0], fact);
  }
  return true;
}
export function appendReviewConfidence(state: State, event: ReviewConfidence): State {
  const existing = state.reviewConfidence?.find(row => row[0] === event[0]);
  if (existing) {
    if (confidenceFact(existing) !== confidenceFact(event)) throw new Error("专项回顾自评标识冲突。");
    return state;
  }
  const next = { ...state, reviewConfidence: [...(state.reviewConfidence ?? []), event] };
  if (!validReviewConfidence(next)) throw new Error("专项回顾自评格式无法识别。");
  return next;
}
export function latestReviewConfidence(events: ReviewConfidence[] | undefined, attemptId: string, index: number, now = Date.now()): ReviewConfidence | undefined {
  return events?.filter(row => row[2] === attemptId && row[3] === index && Date.parse(row[1]) <= now)
    .sort((a, b) => Date.parse(b[1]) - Date.parse(a[1]) || a[4] - b[4] || (a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0))[0];
}
