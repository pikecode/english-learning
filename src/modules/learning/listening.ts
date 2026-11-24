import content from "./listening-notices.json";
import { nextSkillTaskIndex, latestSkillRecords, type SkillRecord } from "./skills";
export const listeningNotices = content.texts;
export interface ListeningTask {
  id: string; audio: string; sentence: string; translation: string;
  template: string; answers: string[]; explanation: string;
  noticeId?: string;
}
export const noticeListeningTasks: ListeningTask[] = listeningNotices.flatMap(notice => notice.questions.map(question => ({
  ...question, noticeId: notice.id, audio: `/audio/listening-notices/${notice.id}.m4a`, sentence: notice.sentence, translation: notice.translation,
})));

export function listeningProgress(records: readonly SkillRecord[], tasks: readonly Pick<ListeningTask, "id">[]) {
  const latest = latestSkillRecords(records, "listening");
  const attempted = tasks.filter(task => latest.has(task.id));
  return {
    total: tasks.length,
    attempted: attempted.length,
    unassistedCorrect: attempted.filter(task => {
      const record = latest.get(task.id)!;
      return record.correct === true && !record.assisted;
    }).length,
  };
}

export function listeningRecommendation(records: readonly SkillRecord[], tasks: readonly Pick<ListeningTask, "id">[], now = Date.now()) {
  const latest = latestSkillRecords(records, "listening");
  const due = tasks.flatMap((task, index) => {
    const record = latest.get(task.id);
    return record && (record.correct !== true || record.assisted) && now - Date.parse(record.at) >= 86400000 ? [index] : [];
  });
  if (due.length) {
    const index = due.reduce((previous, candidate) => Date.parse(latest.get(tasks[candidate].id)!.at) < Date.parse(latest.get(tasks[previous].id)!.at) ? candidate : previous);
    return { index, dueCount: due.length, reason: "上次这项还需巩固，隔一段时间再独立听一遍。通知会整段重听。" };
  }
  const index = nextSkillTaskIndex(records, "listening", tasks);
  return { index, dueCount: 0, reason: tasks[index] && latest.has(tasks[index].id) ? "换一项练过的听记，看看现在能否独立记住。" : "继续一个新的听记小目标。" };
}
