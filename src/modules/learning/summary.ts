import { readSentenceStateStrict, sentenceExpressionKey, sentenceMirrorOwnerKey } from "./sentence-expression-evidence";
import { readWordBank, wordBankEntries, wordBankKey } from "./word-bank";
import { readStateStrict } from "./progress";
import { readVocabularyProfileStrict } from "./vocabulary-profile";
import { readPassageStateStrict, passages } from "./passages";
import { readSkillRecordsStrict } from "./skills";
export interface SummaryEvent {
  id: string;
  title: string;
  detail: string;
  at: string;
  questions: number;
}
export function learningSummary(
  storage: Pick<Storage, "getItem">,
  now: number,
) {
  const bankRaw = storage.getItem(wordBankKey);
  const bank = readWordBank(bankRaw);
  if (bankRaw !== null && bank === null) throw new Error("词卡记录无法识别。");
  const grammar = readStateStrict(storage.getItem("english-learning-v1"));
  const vocabulary = readVocabularyProfileStrict(
    storage.getItem("english-vocabulary-v1"),
  );
  const courses = readPassageStateStrict(storage.getItem("english-passages-v1"));
  const skills = [...new Map(readSkillRecordsStrict(storage.getItem("english-skills-v1")).map(record => [record.id, record])).values()];
  const sentenceRaw = storage.getItem(sentenceMirrorOwnerKey) === (storage.getItem("english-local-owner-v1") || "guest") ? storage.getItem(sentenceExpressionKey) : null;
  const sentences = readSentenceStateStrict(sentenceRaw);
  const events: SummaryEvent[] = [...new Map(grammar.attempts.map(attempt => [attempt.id, attempt])).values()].map((attempt) => ({
    id: attempt.id,
    title: "词汇语法练习",
    detail: `答对 ${attempt.correct}/${attempt.total} 题${attempt.hinted ? " · 使用提示" : ""}`,
    at: attempt.at,
    questions: attempt.total,
  }));
  for (const event of new Map(sentences.attempts.filter(attempt => Date.parse(attempt.at) <= now).map(attempt => [attempt.id, attempt])).values()) events.push({ id: `sentence-${event.id}`, title: `整句改写 · ${sentences.versions[event.versionId].goalLabel}`, detail: `${event.check === "matched" ? "参考吻合" : "表达待核对"}${event.assisted ? " · 借助帮助" : " · 未额外看提示"}`, at: event.at, questions: 0 });
  for (const [id, evidence] of Object.entries(bank?.entries ?? {})) {
    const term = wordBankEntries.find(entry => entry.id === id)?.term ?? "单词";
    const reviews = evidence[4];
    if (!reviews.some(review => review[1] === evidence[0])) events.push({
      id: `word-bank-learn-${id}`, title: `学习词卡 ${term}`,
      detail: "看词义与例句，等待独立检查", at: new Date(evidence[0]).toISOString(), questions: 0,
    });
    for (const review of reviews) events.push({
      id: `word-bank-review-${review[0]}`, title: `词卡${review[2] ? "拼写" : "词义"}检查 · ${term}`,
      detail: review[4] ? review[3] ? "借助帮助完成" : "借助帮助，仍需巩固" : review[3] ? "独立答对" : "需要巩固",
      at: new Date(review[1]).toISOString(), questions: 1,
    });
  }
  for (const [word, item] of Object.entries(vocabulary)) {
    for (const review of new Map((item.reviews ?? []).map(review => [review.id, review])).values())
      events.push({
        id: review.id,
        title: `复习 ${word}`,
        detail: review.correct ? "独立答对" : "需要巩固",
        at: review.at,
        questions: 1,
      });
  }
  for (const record of skills)
    events.push({
      id: record.id,
      title: {
        listening: "听记训练",
        reading: "阅读训练",
        "short-answer": "短文简答",
        writing: "写作版本",
        "oral-response": "口头回应自评",
        cloze: "语篇词汇",
        "word-form": "词形运用",
      }[record.kind],
      detail: record.kind === "oral-response" ? `口头练习自评（非自动评分）${record.assisted ? " · 使用帮助" : ""}` : record.kind === "short-answer"
        ? `${record.answerCheck === "matched" ? "参考事实吻合" : "已提交，待核对"}${record.assisted ? " · 使用帮助" : ""}`
        : `${record.correct === null ? "保存文字表达" : record.correct ? "本次答对" : "需要巩固"}${record.assisted ? " · 使用帮助" : ""}`,
      at: record.at,
      questions: record.correct === null ? 0 : 1,
    });
  for (const [id, record] of Object.entries(courses))
    events.push({
      id: `course-${id}`,
      title: passages.find((passage) => passage.id === id)?.title ?? "短文学习",
      detail: `听读 ${record.listened.length} 句，跟读 ${record.followed.length} 句`,
      at: record.updatedAt,
      questions: 0,
    });
  const evidenceDates = [
    ...events.map((event) => event.at),
    ...Object.values(vocabulary).map((item) => item.at),
  ];
  // All learning days use Shanghai time, including compact word-card day records.
  const dayKey = (date: Date) => new Date(date.getTime() + 8 * 3600000).toISOString().slice(0, 10);
  const days = new Set([...evidenceDates.map(at => dayKey(new Date(at))), ...(bank?.days ?? [])]);
  const learningDays = days.size;
  const week = Array.from({ length: 7 }, (_, index) => {
    const date = new Date(now - (6 - index) * 86400000);
    return {
      label: `${Number(dayKey(date).slice(5, 7))}/${Number(dayKey(date).slice(8))}`,
      active: days.has(dayKey(date)),
    };
  });
  return {
    wordCardsStarted: Object.keys(bank?.entries ?? {}).length,
    learningDays,
    week,
    events: events.sort((a, b) => Date.parse(b.at) - Date.parse(a.at)),
    gradedQuestions: events.reduce(
      (total, event) => total + event.questions,
      0,
    ),
    coursesStarted: Object.keys(courses).length,
    independentSentences: Object.values(courses).reduce(
      (total, item) =>
        total +
        Object.values(item.recalled).filter((value) => value === "independent")
          .length,
      0,
    ),
    skillsCompleted: skills.length + new Set(sentences.attempts.filter(event => Date.parse(event.at) <= now).map(event => event.id)).size,
  };
}
