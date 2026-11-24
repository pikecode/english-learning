import content from "./word-bank-content.json";
export const wordBankEntries = content.entries;
export const wordBankScope = content.scope;
export const wordBankKey = "english-wordbank-v1";
// Evidence: updated time, due time, stage, independently checked, two recent reviews.
export type BankReview = [string, number, 0 | 1, 0 | 1, 0 | 1];
export type BankEvidence = [number, number, number, 0 | 1, BankReview[]];
export interface WordBankState { version: 1; entries: Record<string, BankEvidence>; days: string[] }
export const emptyWordBank = (): WordBankState => ({ version: 1, entries: {}, days: [] });
const known = new Set(wordBankEntries.map(entry => entry.id));
const timestamp = (v: unknown): v is number => typeof v === "number" && Number.isSafeInteger(v) && v > 0 && v < 8640000000000000;
export function readWordBank(raw: string | null): WordBankState | null {
  if (raw === null) return emptyWordBank();
  try {
    const value = JSON.parse(raw);
    if (!value || value.version !== 1 || !value.entries || Array.isArray(value.entries) || typeof value.entries !== "object" || !Array.isArray(value.days) || value.days.length > 4000) return null;
    if (new Set(value.days).size !== value.days.length || !value.days.every((day: unknown) => typeof day === "string" && /^\d{4}-\d{2}-\d{2}$/.test(day) && new Date(day).toISOString().slice(0, 10) === day)) return null;
    for (const [id, item] of Object.entries(value.entries)) {
      if (!known.has(id) || !Array.isArray(item) || item.length !== 5) return null;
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
const dayMs = 86400000;
function saveEntry(state: WordBankState, id: string, evidence: BankEvidence): WordBankState {
  const day = new Date(evidence[0] + 8 * 3600000).toISOString().slice(0, 10);
  return { version: 1, entries: { ...state.entries, [id]: evidence }, days: [...new Set([...state.days, day])].sort().slice(-4000) };
}
export function learnBankWord(state: WordBankState, id: string, at: number): WordBankState {
  if (!known.has(id) || !timestamp(at)) return state;
  const old = state.entries[id];
  if (old && at <= old[0]) return state;
  return saveEntry(state, id, old ? [at, old[1], old[2], old[3], old[4]] : [at, at + dayMs, 0, 0, []]);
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
  return saveEntry(state, id, [review[1], due, stage, pass ? 1 : 0, [...old[4], review].slice(-2)]);
}
export function bankQueue(state: WordBankState, now: number, limit = 5) {
  const due = wordBankEntries.filter(entry => state.entries[entry.id]?.[1] <= now).sort((a, b) => state.entries[a.id][1] - state.entries[b.id][1]);
  const fresh = wordBankEntries.filter(entry => !state.entries[entry.id]).sort((a,b) => Number(b.foundation) - Number(a.foundation));
  return [...due, ...fresh].slice(0, limit);
}
export function bankSpelling(entry: typeof wordBankEntries[number], answer: string) {
  const normalize = (value: string) => value.trim().replace(/[‘’]/g, "'").replace(/\s+/g, " ");
  return entry.acceptedSpellings.some(spelling => entry.caseSensitive ? normalize(answer) === normalize(spelling) : normalize(answer).toLowerCase() === normalize(spelling).toLowerCase());
}
const foundationIds = new Set(wordBankEntries.filter(entry => entry.foundation).map(entry => entry.id));
export function bankFoundationProgress(state: WordBankState) {
  const records = Object.entries(state.entries).filter(([id]) => foundationIds.has(id));
  return { total: foundationIds.size, started: records.length, consolidated: records.filter(([, evidence]) => evidence[2] === 3).length };
}

export type WordBankFilter = "all" | "unseen" | "working" | "consolidated" | "due";
export const wordBankGroups = [...new Set(wordBankEntries.map(entry => entry.group))];
export function bankProgress(state: WordBankState, now: number) {
  const entries = Object.values(state.entries);
  return {
    total: wordBankEntries.length,
    started: entries.length,
    unseen: wordBankEntries.length - entries.length,
    working: entries.filter(item => item[2] < 3).length,
    consolidated: entries.filter(item => item[2] === 3).length,
    due: entries.filter(item => item[1] <= now).length,
    nextDue: entries.filter(item => item[1] > now).reduce<number | null>((earliest, item) => earliest === null ? item[1] : Math.min(earliest, item[1]), null),
  };
}
export function filterBankEntries(state: WordBankState, now: number, filter: WordBankFilter, group = "", query = "") {
  const search = query.trim().toLowerCase();
  return wordBankEntries.filter(entry => {
    const evidence = state.entries[entry.id];
    if (group && entry.group !== group) return false;
    if (search && !`${entry.term} ${entry.meaning}`.toLowerCase().includes(search)) return false;
    switch (filter) {
      case "unseen": return !evidence;
      case "working": return Boolean(evidence && evidence[2] < 3);
      case "consolidated": return evidence?.[2] === 3;
      case "due": return Boolean(evidence && evidence[1] <= now);
      default: return true;
    }
  });
}
export function bankStageText(evidence: BankEvidence | undefined) {
  if (!evidence) return "尚未学习";
  if (evidence[2] === 3) return "已通过三阶段检查，继续间隔复习";
  if (evidence[2] === 2) return "已通过拼写检查，下一次再认词义";
  if (evidence[2] === 1) return "已通过词义检查，下一次练拼写";
  return evidence[3] ? "已独立答对，继续巩固" : "已学，等待独立检查";
}

export function bankSpellingContext(entry: typeof wordBankEntries[number]) {
  const expression = new RegExp(`(?<![A-Za-z0-9_])${entry.term.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}(?![A-Za-z0-9_])`, "i");
  const sentence = entry.sentences.find(item => expression.test(item.en));
  return sentence ? { en: sentence.en.replace(expression, "____"), zh: sentence.zh } : null;
}

export function bankSpellingHint(entry: typeof wordBankEntries[number]) {
  const lengths = [...new Set(entry.acceptedSpellings.map(spelling => (spelling.match(/[a-z]/gi) ?? []).length))].sort((a,b) => a-b);
  const initials = [...new Set(entry.acceptedSpellings.map(spelling => spelling[0]))].join(" / ");
  return `填写这张词卡的单词，${lengths.length > 1 ? "可接受拼写分别有" : "共"} ${lengths.join("、")} 个字母。${lengths.some(length => length > 1) ? `首字母提示：${initials}` : ""}${entry.term.includes("-") ? "词中保留连字符。" : ""}${entry.term.includes("'") ? "词中保留撇号。" : ""}${entry.term.includes(" ") ? `本词组有 ${entry.term.split(/\s+/).length} 个词，保留词间空格。` : ""}`;
}

export function bankMeaningChoices(entry: typeof wordBankEntries[number]) {
  const senses = (meaning: string) => meaning.replace(/（[^）]*）|\([^)]*\)/g, "").split(/[；;、，,]/).map(sense => sense.trim()).filter(Boolean);
  const correct = senses(entry.meaning);
  const alternatives = [...new Set(wordBankEntries
    .filter(item => item.id !== entry.id)
    .sort((a,b) => Number(b.group === entry.group) - Number(a.group === entry.group))
    .filter(item => !senses(item.meaning).some(sense => correct.includes(sense)))
    .map(item => item.meaning))];
  return [entry.meaning, ...alternatives.slice(0, 2)].sort((a,b) => a.localeCompare(b, "zh-CN"));
}

export function bankSpellingInstruction(entry: typeof wordBankEntries[number]) {
  return entry.caseSensitive ? entry.caseInstruction : entry.term.includes(".") ? "填写这个缩写，保留点号。" : "写出这个词的英语拼写。";
}
