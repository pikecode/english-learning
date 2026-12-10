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
