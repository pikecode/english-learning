import content from "./word-bank-content.json";
import {
  wordBankKey,
  wordBankScope,
  emptyWordBank,
  knownWordIds,
  readWordBank,
  learnBankWord,
  bankReviewKind,
  reviewBankWord,
  bankFoundationProgress,
  type BankReview,
  type BankEvidence,
  type WordBankState,
} from "./word-bank-meta";
export {
  wordBankKey,
  wordBankScope,
  emptyWordBank,
  readWordBank,
  learnBankWord,
  bankReviewKind,
  reviewBankWord,
  bankFoundationProgress,
  type BankReview,
  type BankEvidence,
  type WordBankState,
};
export const wordBankEntries = content.entries;
export function bankQueue(state: WordBankState, now: number, limit = 5) {
  const due = wordBankEntries.filter(entry => state.entries[entry.id]?.[1] <= now).sort((a, b) => state.entries[a.id][1] - state.entries[b.id][1]);
  const fresh = wordBankEntries.filter(entry => !state.entries[entry.id]).sort((a,b) => Number(b.foundation) - Number(a.foundation));
  return [...due, ...fresh].slice(0, limit);
}
export function bankSpelling(entry: typeof wordBankEntries[number], answer: string) {
  const normalize = (value: string) => value.trim().replace(/[‘’]/g, "'").replace(/\s+/g, " ");
  return entry.acceptedSpellings.some(spelling => entry.caseSensitive ? normalize(answer) === normalize(spelling) : normalize(answer).toLowerCase() === normalize(spelling).toLowerCase());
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
