import index from "./word-bank-index.json";
export type WordBankIndexTuple = readonly [string, string, number];
export const wordBankScope = index.scope;
export const wordBankKey = "english-wordbank-v1";
export const wordBankIndex = index.entries as unknown as readonly WordBankIndexTuple[];
export const wordBankTotal = wordBankIndex.length;
export const wordBankTermById = new Map<string, string>(
  wordBankIndex.map(([id, term]) => [id, term]),
);
// Evidence: updated time, due time, stage, independently checked, two recent reviews.
export type BankReview = [string, number, 0 | 1, 0 | 1, 0 | 1];
export type BankEvidence = [number, number, number, 0 | 1, BankReview[]];
export interface WordBankState { version: 1; entries: Record<string, BankEvidence>; days: string[] }
export const emptyWordBank = (): WordBankState => ({ version: 1, entries: {}, days: [] });
export const knownWordIds = new Set(wordBankIndex.map(([id]) => id));
const timestamp = (v: unknown): v is number => typeof v === "number" && Number.isSafeInteger(v) && v > 0 && v < 8640000000000000;
export function readWordBank(raw: string | null): WordBankState | null {
  if (raw === null) return emptyWordBank();
  try {
    const value = JSON.parse(raw);
    if (!value || value.version !== 1 || !value.entries || Array.isArray(value.entries) || typeof value.entries !== "object" || !Array.isArray(value.days) || value.days.length > 4000) return null;
    if (new Set(value.days).size !== value.days.length || !value.days.every((day: unknown) => typeof day === "string" && /^\d{4}-\d{2}-\d{2}$/.test(day) && new Date(day).toISOString().slice(0, 10) === day)) return null;
    for (const [id, item] of Object.entries(value.entries)) {
      if (!knownWordIds.has(id) || !Array.isArray(item) || item.length !== 5) return null;
      const [at, due, stage, checked, reviews] = item;
      if (!timestamp(at) || !timestamp(due) || !Number.isInteger(stage) || stage < 0 || stage > 3 || ![0, 1].includes(checked) || !Array.isArray(reviews) || reviews.length > 2) return null;
      const ids = new Set();
      for (const review of reviews) {
        if (!Array.isArray(review) || review.length !== 5 || typeof review[0] !== "string" || !review[0].length || review[0].length > 128 || ids.has(review[0]) || !timestamp(review[1]) || review[1] > at || ![0, 1].includes(review[2]) || ![0, 1].includes(review[3]) || ![0, 1].includes(review[4])) return null;
        ids.add(review[0]);
      }
    }
    return value;
  } catch { return null; }
}
export function bankQueueIds(state: WordBankState, now: number, limit = 5): string[] {
  const due = wordBankIndex.filter(([id]) => state.entries[id]?.[1] <= now).sort((a, b) => state.entries[a[0]][1] - state.entries[b[0]][1]);
  const fresh = wordBankIndex.filter(([id]) => !state.entries[id]).sort((a, b) => b[2] - a[2]);
  return [...due, ...fresh].slice(0, limit).map(([id]) => id);
}
const dayMs = 86400000;
function saveMetaEntry(state: WordBankState, id: string, evidence: BankEvidence): WordBankState {
  const day = new Date(evidence[0] + 8 * 3600000).toISOString().slice(0, 10);
  return { version: 1, entries: { ...state.entries, [id]: evidence }, days: [...new Set([...state.days, day])].sort().slice(-4000) };
}
export function learnBankWord(state: WordBankState, id: string, at: number): WordBankState {
  if (!knownWordIds.has(id) || !timestamp(at)) return state;
  const old = state.entries[id];
  if (old && at <= old[0]) return state;
  return saveMetaEntry(state, id, old ? [at, old[1], old[2], old[3], old[4]] : [at, at + dayMs, 0, 0, []]);
}
export function bankReviewKind(evidence: BankEvidence): 0 | 1 {
  return evidence[2] === 1 ? 1 : evidence[2] === 3 ? (evidence[4].at(-1)?.[2] === 0 ? 1 : 0) : 0;
}
export function reviewBankWord(state: WordBankState, id: string, review: BankReview): WordBankState {
  const old = state.entries[id];
  if (!old || review[1] <= old[0] || old[4].some(item => item[0] === review[0])) return state;
  const pass = review[3] === 1 && review[4] === 0;
  const eligible = review[1] >= old[1] && review[2] === bankReviewKind(old);
  const stage = !pass ? 0 : eligible ? Math.min(3, old[2] + 1) : old[2];
  const due = !pass ? review[1] + dayMs : eligible ? review[1] + [1, 1, 3, 7][stage] * dayMs : old[1];
  return saveMetaEntry(state, id, [review[1], due, stage, pass ? 1 : 0, [...old[4], review].slice(-2)]);
}
const foundationMetaIds = new Set(wordBankIndex.filter(([, , foundation]) => foundation === 1).map(([id]) => id));
export function bankFoundationProgress(state: WordBankState) {
  const records = Object.entries(state.entries).filter(([id]) => foundationMetaIds.has(id));
  return { total: foundationMetaIds.size, started: records.length, consolidated: records.filter(([, evidence]) => evidence[2] === 3).length };
}
export function nextWordRoundMeta(state: WordBankState, now: number) {
  const queue = bankQueueIds(state, now);
  const fresh = queue.filter(id => !state.entries[id]).length;
  const review = queue.length - fresh;
  const parts = [review ? `复习 ${review} 个词` : "", fresh ? `认识 ${fresh} 个新词` : ""].filter(Boolean);
  return { total: queue.length, fresh, review, description: parts.join("，再") };
}
export const wordBankChunkSize = 100;
const wordIndexPos = new Map<string, number>(wordBankIndex.map(([id], position) => [id, position]));
export function wordChunkId(id: string): number {
  const position = wordIndexPos.get(id);
  return position === undefined ? -1 : Math.floor(position / wordBankChunkSize);
}
export type WordBankFilter = "all" | "unseen" | "working" | "consolidated" | "due";
export function bankProgressMeta(state: WordBankState, now: number) {
  const entries = Object.values(state.entries);
  return {
    total: wordBankTotal,
    started: entries.length,
    unseen: wordBankTotal - entries.length,
    working: entries.filter(item => item[2] < 3).length,
    consolidated: entries.filter(item => item[2] === 3).length,
    due: entries.filter(item => item[1] <= now).length,
    nextDue: entries.filter(item => item[1] > now).reduce<number | null>((earliest, item) => earliest === null ? item[1] : Math.min(earliest, item[1]), null),
  };
}
export function bankStageTextMeta(evidence: BankEvidence | undefined) {
  if (!evidence) return "尚未学习";
  if (evidence[2] === 3) return "已通过三阶段检查，继续间隔复习";
  if (evidence[2] === 2) return "已通过拼写检查，下一次再认词义";
  if (evidence[2] === 1) return "已通过词义检查，下一次练拼写";
  return evidence[3] ? "已独立答对，继续巩固" : "已学，等待独立检查";
}
export function nearbyWordGoalMeta(state: WordBankState) {
  const foundation = bankFoundationProgress(state);
  const phase = foundation.started < foundation.total ? "learn" : "review";
  const count = phase === "learn" ? foundation.started : foundation.consolidated;
  const complete = foundation.consolidated === foundation.total;
  const start = Math.floor(Math.max(0, count - Number(complete)) / 5) * 5;
  const target = complete ? foundation.total : Math.min(foundation.total, start + 5);
  return { phase, complete, count, total: foundation.total, value: count - start, size: target - start, remaining: target - count, target };
}
export function wordStageDistributionMeta(state: WordBankState, now: number) {
  const stages = [0, 0, 0, 0];
  let latestHelp = 0, due = 0;
  for (const [id] of wordBankIndex) {
    const evidence = state.entries[id];
    if (!evidence) continue;
    stages[evidence[2]]++;
    const past = evidence[4].filter(review => review[1] <= now);
    const latestAt = Math.max(...past.map(review => review[1]));
    if (past.some(review => review[1] === latestAt && review[4] === 1)) latestHelp++;
    if (evidence[1] <= now) due++;
  }
  return { unseen: wordBankTotal - stages.reduce((sum, count) => sum + count, 0), waiting: stages[0], meaning: stages[1], spelling: stages[2], consolidated: stages[3], latestHelp, due };
}
