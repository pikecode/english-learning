import { noticeTimeCourse, noticeTimeProgress } from "./notice-time-course";
import { defaultLearningRoute, type LearningRoute } from "./learning-route";
import { readWordBank, wordBankKey, bankQueue, wordBankEntries } from "./word-bank";
import { readStateStrict } from "./progress";
import { readPassageStateStrict, passages as passageContent } from "./passages";
import { readSkillRecordsStrict, latestSkillRecords, type SkillKind } from "./skills";
import { listeningTasks, readingTasks, writingTasks } from "./skill-content";
import { shortAnswerTasks } from "./short-answer";
import { clozeTasks, clozeTexts, clozeRecommendation } from "./cloze";
import { wordFormTasks, nextWordFormTask } from "./word-form";
import { listeningRecommendation } from "./listening";
import { readingRecommendation } from "./reading";
import { oralResponseTasks } from "./oral-response";
import { lessons } from "./content";
import { recommendedGrammarTask } from "./curriculum";
import { latestCurrentSentenceAttempts, nextSentenceTask, sentenceTasks } from "./sentence-expression";
import { readSentenceStateStrict, sentenceExpressionKey, sentenceMirrorOwnerKey } from "./sentence-expression-evidence";
export type DailyBudget = 20 | 30 | 45;
export interface DailyTask { id: string; title: string; minutes: number; done: boolean; due: boolean; available?: boolean; targetKind?: SkillKind; targetLessonId?: string; resumeCourse?: boolean; nextReviewAt?: number; evidence: string; destination: "words" | "passages" | "grammar" | "skills" | "sentences" | "course" }
const shanghaiDay = (at: number) => new Date(at + 8 * 3600000).toISOString().slice(0, 10);
/** Read-only domain plan. Completion means saved activity, never mastery. */
export function dailyPlan(storage: Pick<Storage, "getItem">, now: number, budget: DailyBudget, route: LearningRoute = { ...defaultLearningRoute, focus: "balanced" }) {
  if (![20, 30, 45].includes(budget) || !Number.isFinite(now)) throw new Error("每日安排参数无效。");
  const today = shanghaiDay(now);
  const isToday = (at: number) => at <= now && shanghaiDay(at) === today;
  const bank = readWordBank(storage.getItem(wordBankKey));
  if (!bank) throw new Error("词卡记录无法读取。");
  const grammar = readStateStrict(storage.getItem("english-learning-v1"));
  const selectedLesson = route.focus === "grammar" && route.lessonId ? lessons.find(lesson => lesson.id === route.lessonId) : undefined;
  const selectedDue = selectedLesson && grammar.progress[selectedLesson.id]?.due;
  const grammarTask = selectedLesson ? { lesson: selectedLesson, mode: selectedDue && Date.parse(selectedDue) <= now ? "review" as const : "practice" as const } : recommendedGrammarTask(grammar, now);
  const grammarToday = grammar.attempts.filter(item => item.mode !== "diagnostic" && (!selectedLesson || item.lessonId === selectedLesson.id) && lessons.some(lesson => lesson.id === item.lessonId) && isToday(Date.parse(item.at)))
    .sort((a, b) => Date.parse(b.at) - Date.parse(a.at) || b.id.localeCompare(a.id))[0];
  const grammarShown = grammarToday ? lessons.find(lesson => lesson.id === grammarToday.lessonId)! : grammarTask.lesson;
  const owner = storage.getItem("english-local-owner-v1") || "guest";
  const sentenceState = readSentenceStateStrict(storage.getItem(sentenceMirrorOwnerKey) === owner ? storage.getItem(sentenceExpressionKey) : null);
  const sentenceLatest = [...latestCurrentSentenceAttempts(sentenceState, now).values()].sort((a,b) => Date.parse(b.at)-Date.parse(a.at) || Number(b.assisted)-Number(a.assisted) || b.id.localeCompare(a.id));
  const sentenceToday = sentenceLatest.find(event => isToday(Date.parse(event.at)));
  const grammarLatest = grammar.attempts.filter(item => item.mode !== "diagnostic" && lessons.some(lesson => lesson.id === item.lessonId) && Date.parse(item.at) <= now).sort((a,b) => Date.parse(b.at)-Date.parse(a.at) || b.id.localeCompare(a.id))[0];
  // One language slot: saved activity seals today; otherwise alternate domains.
  const sentenceShownToday = !!sentenceToday && (!grammarToday || Date.parse(sentenceToday.at) > Date.parse(grammarToday.at));
  const chooseSentence = route.focus === "writing" || (route.focus !== "grammar" && (grammarToday || sentenceToday ? sentenceShownToday : !!grammarLatest && (!sentenceLatest[0] || Date.parse(grammarLatest.at) >= Date.parse(sentenceLatest[0].at))));
  const sentenceNext = nextSentenceTask(sentenceState, now);
  const sentenceTask = sentenceToday && (sentenceShownToday || route.focus === "writing") ? sentenceTasks.find(task => task.id === sentenceState.versions[sentenceToday.versionId].taskId)! : sentenceTasks[sentenceNext.index];
  const languageDone = route.focus === "grammar" ? !!grammarToday : route.focus === "writing" ? !!sentenceToday : !!grammarToday || !!sentenceToday;
  const allPassages = readPassageStateStrict(storage.getItem("english-passages-v1"));
  const passages = Object.fromEntries(Object.entries(allPassages).filter(([id]) => passageContent.some(item => item.id === id)));
  const skills = readSkillRecordsStrict(storage.getItem("english-skills-v1"));
  const readingNext = readingRecommendation(skills, readingTasks, now);
  const listeningNext = listeningRecommendation(skills, listeningTasks, now);
  const applicationFocus = route.focus === "listening" ? "listening" : ["reading", "grammar"].includes(route.focus) ? "reading" : null;
  const applicationDue = ([
    { kind: "reading" as const, count: readingNext.dueCount, id: readingTasks[readingNext.index].id, reason: readingNext.reason },
    { kind: "listening" as const, count: listeningNext.dueCount, id: listeningTasks[listeningNext.index].id, reason: listeningNext.reason },
  ]).filter(item => item.count > 0 && (!applicationFocus || item.kind === applicationFocus)).sort((a, b) => Date.parse(latestSkillRecords(skills, a.kind).get(a.id)!.at) - Date.parse(latestSkillRecords(skills, b.kind).get(b.id)!.at))[0];
  const wordFormNext = nextWordFormTask(skills, now);
  const wordFormRecord = latestSkillRecords(skills, "word-form").get(wordFormTasks[wordFormNext.index].id);
  const wordFormDue = !!wordFormRecord && (wordFormRecord.correct !== true || wordFormRecord.assisted) && now - Date.parse(wordFormRecord.at) >= 86400000;
  const wordCount = Object.values(bank.entries).filter(item => isToday(item[0])).length;
  // Today's evidence plus the queue remains stable as a small remaining round
  // is completed. Do not demand five words when only one or two are available.
  const wordTarget = Math.min(5, new Set([
    ...Object.entries(bank.entries).filter(([, item]) => isToday(item[0])).map(([id]) => id),
    ...bankQueue(bank, now, wordBankEntries.length).map(entry => entry.id),
  ]).size);
  const known: Record<SkillKind, readonly { id: string }[]> = { listening: listeningTasks, reading: readingTasks, writing: writingTasks, "short-answer": shortAnswerTasks, cloze: clozeTasks, "word-form": wordFormTasks, "oral-response": oralResponseTasks };
  const knownRecords = skills.filter(record => known[record.kind].some(task => task.id === record.taskId) && (record.kind !== "short-answer" || shortAnswerTasks.some(task => task.id === record.taskId && task.questions.some(question => question.id === record.questionId))));
  const skillDone = (kinds: SkillKind[]) => knownRecords.some(record => kinds.includes(record.kind) && isToday(Date.parse(record.at)));
  const applicationToday = knownRecords.filter(record => ["listening", "reading", "short-answer"].includes(record.kind) && (!applicationFocus || record.kind === applicationFocus) && isToday(Date.parse(record.at)))
    .sort((a, b) => Date.parse(b.at) - Date.parse(a.at) || Number(b.assisted) - Number(a.assisted) || b.id.localeCompare(a.id))[0];
  const applicationLabel = applicationToday?.kind === "listening" ? "听记" : applicationToday?.kind === "reading" ? "阅读" : "简答";
  let tasks: DailyTask[] = [
    { id: "words", title: wordTarget === 5 ? "完成一轮五词学习或复习" : wordTarget ? `完成剩余${wordTarget}词的学习或复习` : "词卡暂时没有待练任务", minutes: wordTarget ? 4 : 0, done: wordTarget > 0 && wordCount >= wordTarget, available: wordTarget > 0, due: Object.values(bank.entries).some(item => item[1] <= now), evidence: wordTarget ? `今天有记录的不同词 ${wordCount} / ${wordTarget}` : "暂无新词或到期复习，等到期再练，不必为了凑数提前复测。", destination: "words" },
    { id: "passages", title: "推进一篇短文的听读与回忆", minutes: 7, done: Object.values(passages).some(item => isToday(Date.parse(item.updatedAt)) && (item.listened.length > 0 || item.followed.length > 0 || Object.keys(item.recalled).length > 0 || item.transfer)), due: Object.values(passages).some(item => item.dueAt && Date.parse(item.dueAt) <= now), evidence: "以今天保存的短文阶段活动为据", destination: "passages" },
    chooseSentence
      ? { id: "grammar", title: `${languageDone ? "已练整句" : sentenceNext.dueCount > 0 ? "到期整句复习" : "练一句"}：${sentenceTask.goalLabel}`, minutes: 4, done: languageDone, due: !languageDone && sentenceNext.dueCount > 0, evidence: languageDone ? `今天已保存整句表达，练过不等于掌握。${sentenceToday!.check === "needs-review" ? "这句还需核对。" : "本次与参考句吻合。"}${sentenceToday!.assisted ? "本次借助帮助。" : ""}` : sentenceNext.dueCount > 0 ? "先复习上次需要帮助的一句，保存后完成这一步。" : "把原句变一变，保存一句即可完成这一步。", destination: "sentences" }
      : { id: "grammar", title: `${grammarToday ? "已练专项" : grammarTask.mode === "review" ? "到期复习" : "专项练习"}：${grammarShown.title}`, minutes: 4, done: languageDone, due: !languageDone && grammarTask.mode === "review", evidence: grammarToday ? "今天保存了这项练习；练过不等于掌握，其他目标留待后续安排。" : route.focus === "grammar" ? `${grammarShown.goal}；先练选中的知识点，需要时再看解释。` : `${grammarShown.goal}；诊断不代替专项练习；语法和整句轮换安排`, destination: "grammar", ...(selectedLesson ? { targetLessonId: selectedLesson.id } : {}) },
    { id: "application", title: applicationToday ? `今天已练${applicationLabel}` : applicationDue ? applicationDue.kind === "listening" ? "复习一项到期听记" : "复习一道到期阅读" : "练一次听记、阅读或简答", minutes: 5, done: !!applicationToday, due: !applicationToday && !!applicationDue, targetKind: applicationToday?.kind ?? applicationDue?.kind ?? "reading", evidence: applicationToday ? `今天已保存${applicationLabel}记录；练过不等于独立掌握。${applicationToday.assisted ? "本次使用过帮助。" : ""}` : applicationDue?.reason ?? "保存一次对应训练即可，答错也算今天练过", destination: "skills" },
  ];
  if (budget >= 30 || route.focus === "writing") tasks.push(
    { id: "writing", title: "留下一版英文小草稿", minutes: 7, done: skills.some(record => record.kind === "writing" && writingTasks.some(task => task.id === record.taskId) && record.text?.trim() && isToday(Date.parse(record.at))), due: false, evidence: "词数和自评不代表表达质量", destination: "skills" },
    { id: "oral", title: "回应一个口头情境并自评", minutes: 3, done: skillDone(["oral-response"]), due: false, evidence: "只记自报练过，不自动评分", destination: "skills" },
  );
  if (budget >= 45) tasks.push(
    { id: "cloze", title: "完成一篇语篇词汇练习", minutes: 7, done: clozeTexts.some(text => text.blanks.every(blank => skills.some(record => record.kind === "cloze" && record.taskId === blank.id && isToday(Date.parse(record.at))))), due: clozeRecommendation(skills, now).dueCount > 0, evidence: "按整篇四空保存", destination: "skills" },
    { id: "word-form", title: "练习一个词形语境", minutes: 5, done: skillDone(["word-form"]), due: wordFormDue, evidence: "换句子检查词形选择", destination: "skills" },
  );
  if (route.focus === "notice-time") {
    const course = noticeTimeProgress(skills, now);
    tasks = [{ id: noticeTimeCourse.id, title: noticeTimeCourse.title, minutes: noticeTimeCourse.minutes, done: course.today, due: course.due, available: !course.check || course.today || course.due, evidence: course.evidence, destination: "course", resumeCourse: course.resume, ...(course.nextReviewAt !== null ? { nextReviewAt: course.nextReviewAt } : {}) }];
  } else if (route.focus !== "balanced") {
    const ids = { vocabulary: ["words", "passages"], grammar: ["grammar", "application"], listening: ["application", "passages"], reading: ["application", "passages"], writing: ["grammar", "writing"] }[route.focus];
    tasks = tasks.filter(task => ids.includes(task.id));
    if (applicationFocus) tasks = tasks.map(task => task.id === "application" ? { ...task, targetKind: applicationFocus, title: applicationToday ? `今天已练${applicationLabel}` : `练一次${applicationFocus === "listening" ? "听记" : "阅读"}`, evidence: applicationToday ? task.evidence : applicationFocus === "listening" ? listeningNext.reason : readingNext.reason } : task);
    tasks.sort((a,b) => Number(a.done) - Number(b.done) || ids.indexOf(a.id) - ids.indexOf(b.id));
  } else tasks.sort((a, b) => Number(a.available === false) - Number(b.available === false) || Number(a.done) - Number(b.done) || Number(b.due) - Number(a.due));
  return { today, budget, tasks, total: tasks.filter(task => task.available !== false).length, completed: tasks.filter(task => task.available !== false && task.done).length, estimatedMinutes: tasks.reduce((sum, task) => sum + task.minutes, 0) };
}
