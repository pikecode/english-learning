import { bankFoundationProgress, bankQueue, wordBankEntries, type WordBankState } from "./word-bank";

export type WordOutcome = "learned" | "independent" | "assisted" | "needsPractice";
export interface SavedWordStep { eventId: string; wordId: string; outcome: WordOutcome; mode: "learn" | "meaning" | "spelling" }
const entries = new Map(wordBankEntries.map(entry => [entry.id, entry]));
export const wordOutcomeLabels: Record<WordOutcome, string> = {
  learned: "已认读", independent: "独立答对", assisted: "借助帮助", needsPractice: "下次再练",
};

// Presentation only: never writes evidence, changes stages, or grants points.
export function wordRoundFeedback(steps: SavedWordStep[]) {
  const seen = new Set<string>();
  const counts = { learned: 0, independent: 0, assisted: 0, needsPractice: 0 };
  const cards = steps.flatMap(step => {
    const entry = entries.get(step.wordId);
    if (!entry || seen.has(step.eventId)) return [];
    seen.add(step.eventId); counts[step.outcome]++;
    return [{ ...step, term: entry.term, meaning: entry.meaning, label: wordOutcomeLabels[step.outcome] }];
  });
  const recognition = counts.independent > 0 ? "我能独立完成词卡检查了" : counts.assisted > 0 ? "我能借助帮助继续学下去" : counts.needsPractice > 0 ? "我知道接下来要巩固哪些词了" : "我完成了这一小步";
  return { cards, counts, recognition };
}

export function nextWordRound(state: WordBankState, now: number) {
  const queue = bankQueue(state, now);
  const fresh = queue.filter(entry => !state.entries[entry.id]).length;
  const review = queue.length - fresh;
  const parts = [review ? `复习 ${review} 个词` : "", fresh ? `认识 ${fresh} 个新词` : ""].filter(Boolean);
  return { total: queue.length, fresh, review, description: parts.join("，再") };
}

export function nearbyWordGoal(state: WordBankState) {
  const foundation = bankFoundationProgress(state);
  const phase = foundation.started < foundation.total ? "learn" : "review";
  const count = phase === "learn" ? foundation.started : foundation.consolidated;
  const complete = foundation.consolidated === foundation.total;
  const start = Math.floor(Math.max(0, count - Number(complete)) / 5) * 5;
  const target = complete ? foundation.total : Math.min(foundation.total, start + 5);
  return { phase, complete, count, total: foundation.total, value: count - start, size: target - start, remaining: target - count, target };
}

export function wordStageDistribution(state: WordBankState, now: number) {
  const stages = [0, 0, 0, 0];
  let latestHelp = 0, due = 0;
  for (const entry of wordBankEntries) {
    const evidence = state.entries[entry.id]; if (!evidence) continue;
    stages[evidence[2]]++;
    const past = evidence[4].filter(review => review[1] <= now);
    const latestAt = Math.max(...past.map(review => review[1]));
    if (past.some(review => review[1] === latestAt && review[4] === 1)) latestHelp++;
    if (evidence[1] <= now) due++;
  }
  return { unseen: wordBankEntries.length - stages.reduce((sum, count) => sum + count, 0), waiting: stages[0], meaning: stages[1], spelling: stages[2], consolidated: stages[3], latestHelp, due };
}
