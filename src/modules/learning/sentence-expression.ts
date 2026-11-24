import content from "./sentence-expression-content.json";
import { cloneSentenceVersion, sentenceVersionId, type SentenceVersion, type SentenceAttempt, type SentenceState } from "./sentence-expression-evidence";
export type SentenceTask = Omit<SentenceVersion, "taskId"> & { id: string };
export const sentenceTasks = content.tasks as SentenceTask[];
export const sentenceGoals = [
  { id: "negative-be", label: "be句的否定" },
  { id: "negative-do", label: "do/does句的否定" },
  { id: "question-be", label: "be句的一般疑问" },
  { id: "question-do", label: "do/does句的一般疑问" },
] as const;
export function sentenceTaskVersion(task: SentenceTask): SentenceVersion {
  const { id, ...snapshot } = task;
  return cloneSentenceVersion({ taskId: id, ...snapshot });
}
const strength = (event: SentenceAttempt) => event.check !== "matched" ? 0 : event.assisted ? 1 : 2;
export function latestCurrentSentenceAttempts(state: SentenceState, now = Date.now()): Map<string, SentenceAttempt> {
  if (!Number.isFinite(now)) throw new Error("句子练习时间参数无效。");
  const expected = new Map(sentenceTasks.map(task => [sentenceVersionId(sentenceTaskVersion(task)), task.id]));
  const latest = new Map<string, SentenceAttempt>();
  for (const event of state.attempts) {
    const taskId = expected.get(event.versionId), at = Date.parse(event.at);
    if (!taskId || at > now) continue;
    const previous = latest.get(taskId), before = previous ? Date.parse(previous.at) : -Infinity;
    if (!previous || at > before || (at === before && (strength(event) < strength(previous) || (strength(event) === strength(previous) && event.id > previous.id)))) latest.set(taskId, event);
  }
  return latest;
}
export function sentenceGoalProgress(state: SentenceState, now = Date.now()) {
  const latest = latestCurrentSentenceAttempts(state, now);
  return sentenceGoals.map(goal => {
    const tasks = sentenceTasks.filter(task => task.goalId === goal.id);
    const matching = tasks.flatMap(task => latest.get(task.id) ? [latest.get(task.id)!] : []);
    const pending = matching.filter(event => event.check === "needs-review").length;
    const assistedMatched = matching.filter(event => event.check === "matched" && event.assisted).length;
    const unassistedMatched = matching.filter(event => event.check === "matched" && !event.assisted).length;
    return { ...goal, total: tasks.length, attempted: matching.length, unattempted: tasks.length - matching.length, pending, assistedMatched, unassistedMatched };
  });
}
export function sentenceProgress(state: SentenceState, now = Date.now()) {
  return sentenceGoalProgress(state, now).reduce((sum, goal) => ({
    total: sum.total + goal.total, attempted: sum.attempted + goal.attempted,
    unattempted: sum.unattempted + goal.unattempted, pending: sum.pending + goal.pending,
    assistedMatched: sum.assistedMatched + goal.assistedMatched, unassistedMatched: sum.unassistedMatched + goal.unassistedMatched,
  }), { total: 0, attempted: 0, unattempted: 0, pending: 0, assistedMatched: 0, unassistedMatched: 0 });
}
export function nextSentenceTask(state: SentenceState, now = Date.now()) {
  const latest = latestCurrentSentenceAttempts(state, now);
  if (!sentenceTasks.length) return { index: -1, dueCount: 0, reason: "暂时没有句子练习，请稍后再来。" };
  const byOldest = (indices: number[]) => [...indices].sort((left, right) => {
    const a = latest.get(sentenceTasks[left].id)!, b = latest.get(sentenceTasks[right].id)!;
    return Date.parse(a.at) - Date.parse(b.at) || left - right;
  })[0];
  const due = sentenceTasks.flatMap((task, index) => {
    const event = latest.get(task.id);
    return event && (event.check !== "matched" || event.assisted) && now - Date.parse(event.at) >= 86400000 ? [index] : [];
  });
  if (due.length) return { index: byOldest(due), dueCount: due.length, reason: "上次这句还需核对或用过提示，隔一段时间再独立试试。" };
  const unseen = sentenceTasks.findIndex(task => !latest.has(task.id));
  if (unseen !== -1) return { index: unseen, dueCount: 0, reason: "新的小目标：根据要求改写一整句。" };
  return { index: byOldest(sentenceTasks.map((_, index) => index)), dueCount: 0, reason: "换一句练过的句子，看看现在能否独立完成。" };
}
