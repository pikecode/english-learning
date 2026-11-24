import content from "./short-answer-content.json";
import { normalizeEnglishAnswer } from "./answers";
import type { SkillRecord } from "./skills";
export const shortAnswerTasks = content.tasks;
export function checkShortAnswer(answers: readonly string[], answer: string): "matched" | "needs-review" {
  return answers.map(normalizeEnglishAnswer).includes(normalizeEnglishAnswer(answer)) ? "matched" : "needs-review";
}
const knownShortAnswerRecords = (records: readonly SkillRecord[]) => records.filter(record => record.kind === "short-answer" && shortAnswerTasks.some(task => task.id === record.taskId && task.questions.some(question => question.id === record.questionId)));
const strength = (record: SkillRecord) => record.answerCheck !== "matched" ? 0 : record.assisted ? 1 : 2;
const newestEvidence = (a: SkillRecord, b: SkillRecord) => Date.parse(b.at) - Date.parse(a.at) || strength(a) - strength(b) || (a.id === b.id ? 0 : a.id > b.id ? -1 : 1);
export function shortAnswerProgress(records: readonly SkillRecord[]) {
  const latest = new Map<string, SkillRecord>();
  for (const record of knownShortAnswerRecords(records).sort(newestEvidence)) {
    const key = JSON.stringify([record.taskId, record.questionId]);
    if (!latest.has(key)) latest.set(key, record);
  }
  return shortAnswerTasks.map(task => {
    const matching = task.questions.flatMap(question => {
      const record = latest.get(JSON.stringify([task.id, question.id]));
      return record ? [record] : [];
    });
    const needsReview = matching.filter(record => record.answerCheck !== "matched").length;
    const unassistedMatched = matching.filter(record => record.answerCheck === "matched" && !record.assisted).length;
    const assistedMatched = matching.filter(record => record.answerCheck === "matched" && record.assisted).length;
    const pendingQuestions = task.questions.flatMap(question => {
      const record = latest.get(JSON.stringify([task.id, question.id]));
      return record?.answerCheck === "needs-review" ? [{ id: question.id, question: question.question, answer: record.text }] : [];
    });
    return { pendingQuestions, id: task.id, title: task.title, total: task.questions.length, attempted: matching.length, unattempted: task.questions.length - matching.length, needsReview, unassistedMatched, assistedMatched };
  });
}
export function shortAnswerPlan(records: readonly SkillRecord[]) {
  const known = knownShortAnswerRecords(records);
  const latest = known.sort(newestEvidence)[0];
  const lastTask = shortAnswerTasks.find(task => task.id === latest?.taskId);
  if (latest && lastTask) {
    const submitted = lastTask.questions.flatMap(question => known.filter(record => record.roundId === latest.roundId && record.taskId === lastTask.id && record.questionId === question.id).sort(newestEvidence).slice(0, 1));
    const index = lastTask.questions.findIndex(question => !submitted.some(record => record.questionId === question.id));
    if (index !== -1) return { task: lastTask, index, roundId: latest.roundId!, submitted };
    return { task: shortAnswerTasks[(shortAnswerTasks.indexOf(lastTask) + 1) % shortAnswerTasks.length], index: 0, roundId: null, submitted: [] };
  }
  return { task: shortAnswerTasks[0], index: 0, roundId: null, submitted: [] };
}
