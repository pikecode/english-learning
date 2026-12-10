"use client";
import { SentenceExpressionEntry } from "./sentence-expression-training";
import {
  wordFormTasks,
  wordFormProgress,
  wordFormCategoryProgress,
  wordFormContextProgress,
} from "../modules/learning/word-form";
import { clozeProgress, clozeRecommendation } from "../modules/learning/cloze";
import {
  listeningProgress,
  listeningRecommendation,
} from "../modules/learning/listening";
import { writingProgress } from "../modules/learning/writing";
import {
  oralResponseProgress,
  oralResponseGoals,
} from "../modules/learning/oral-response";
import {
  readingRecommendation,
  readingProgress,
} from "../modules/learning/reading";
import { shortAnswerProgress } from "../modules/learning/short-answer";
import type { SkillKind, SkillRecord } from "../modules/learning/skills";
import {
  listeningTasks,
  readingTasks,
  writingTasks,
} from "../modules/learning/skill-content";

export const skillNames: Record<SkillKind, string> = {
  cloze: "语篇选词与首字母",
  "word-form": "单词形式练习",
  listening: "听记关键信息",
  reading: "图表与短文阅读",
  "short-answer": "短文阅读简答",
  writing: "英文消息写作",
  "oral-response": "口头回应练习",
};

const skillEyebrows: Record<SkillKind, string> = {
  listening: "听力 · 约 2 分钟",
  reading: "阅读 · 约 3 分钟",
  "short-answer": "阅读简答 · 约 5 分钟",
  writing: "写作 · 约 5 分钟",
  "oral-response": "口头回应 · 约 2 分钟",
  cloze: "词汇运用 · 约 4 分钟",
  "word-form": "词形运用 · 每题约 1 分钟",
};

const skillDescriptions: Record<SkillKind, string> = {
  listening: "先听短句，再练通知中的时间、地点和物品。",
  reading: "读图表和短文，练习定位、主旨、指代与推断。",
  "short-answer": "读一篇短文，用英语回答三个问题。",
  writing: "围绕生活场景，写清楚自己的想法。",
  "oral-response": "先回应一个情境，再回顾自己说清了哪些要点。",
  cloze: "结合整篇意思，选择词语或根据首字母填空。",
  "word-form": "把名词、代词和动词等放进句子，用对形式。",
};

export default function SkillsOverview({
  records,
  recordsReady,
  recordsError,
  saving,
  onBegin,
  onStartSentences,
}: {
  records: SkillRecord[];
  recordsReady: boolean;
  recordsError: boolean;
  saving: boolean;
  onBegin: (kind: SkillKind) => void;
  onStartSentences: () => void;
}) {
  const oralProgress = oralResponseProgress(records);
  const shortAnswerGoals = shortAnswerProgress(records);
  const shortAnswerTotals = shortAnswerGoals.reduce(
    (total, goal) => ({
      total: total.total + goal.total,
      attempted: total.attempted + goal.attempted,
      matched: total.matched + goal.unassistedMatched,
      pending: total.pending + goal.needsReview,
    }),
    { total: 0, attempted: 0, matched: 0, pending: 0 },
  );
  const readingGoals = readingProgress(records, readingTasks);
  const readingTotals = readingGoals.reduce(
    (total, goal) => ({
      attempted: total.attempted + goal.attempted,
      independent: total.independent + goal.unassistedCorrect,
    }),
    { attempted: 0, independent: 0 },
  );
  const readingDue = readingRecommendation(records, readingTasks).dueCount;
  const currentWordFormContext = wordFormContextProgress(records);
  const currentWordFormProgress = wordFormProgress(records);
  const clozeDue = clozeRecommendation(records).dueCount;
  const currentClozeProgress = clozeProgress(records);
  const listeningDue = listeningRecommendation(records, listeningTasks).dueCount;
  const currentListeningProgress = listeningProgress(records, listeningTasks);
  const writingGoals = writingProgress(records, writingTasks);

  return (
    <>
      <div className="home-intro">
        <p className="eyebrow">把学过的英语，用起来</p>
        <h1>听得懂，也能表达。</h1>
        <p>从短任务开始，练习获取信息和组织表达。</p>
      </div>
      <div className="cards skills-cards-grid">
        {(Object.keys(skillNames) as SkillKind[]).map((kind) => (
          <article key={kind} id={`skill-${kind}`} tabIndex={-1}>
            <p className="eyebrow">{skillEyebrows[kind]}</p>
            <h3>{skillNames[kind]}</h3>
            <p>{skillDescriptions[kind]}</p>
            <p className="scope-note">
              {!recordsReady ? (
                "正在读取训练进度…"
              ) : recordsError ? (
                "训练进度暂不可读取"
              ) : kind === "oral-response" ? (
                <span aria-label="口头回应自报目标">
                  自报练过 {oralProgress.attempted} / {oralProgress.total}{" "}
                  个情境 · 不含自动评分
                </span>
              ) : kind === "short-answer" ? (
                <span aria-label="简答训练目标">
                  已答 {shortAnswerTotals.attempted} / {shortAnswerTotals.total}{" "}
                  问 · 未看帮助且事实吻合 {shortAnswerTotals.matched} 问 · 待核对{" "}
                  {shortAnswerTotals.pending} 问
                </span>
              ) : kind === "writing" ? (
                <span aria-label="写作训练目标">
                  已留稿 {writingGoals.filter((goal) => goal.attempted).length}{" "}
                  / {writingGoals.length} 题 · 最近达到练习词数{" "}
                  {writingGoals.filter((goal) => goal.lengthReached).length} 题
                </span>
              ) : kind === "reading" ? (
                <span aria-label="阅读训练目标">
                  已练 {readingTotals.attempted} / {readingTasks.length} 题 ·
                  最近未看帮助答对 {readingTotals.independent} 题 · 到期巩固{" "}
                  {readingDue} 题
                </span>
              ) : kind === "word-form" ? (
                <span aria-label="词形练习目标">
                  已练 {currentWordFormProgress.attempted} /{" "}
                  {currentWordFormProgress.total} 题 · 最近未看帮助答对{" "}
                  {currentWordFormProgress.unassistedCorrect} 题
                </span>
              ) : kind === "cloze" ? (
                <span aria-label="语篇词汇目标">
                  已练 {currentClozeProgress.attempted} /{" "}
                  {currentClozeProgress.total} 空 · 最近未看帮助答对{" "}
                  {currentClozeProgress.unassistedCorrect} 空
                </span>
              ) : (
                <span aria-label="听记练习目标">
                  已练 {currentListeningProgress.attempted} /{" "}
                  {currentListeningProgress.total} 项 · 最近未看帮助答对{" "}
                  {currentListeningProgress.unassistedCorrect} 项
                </span>
              )}
            </p>
            {kind === "cloze" && clozeDue > 0 && (
              <p className="scope-note" aria-label="语篇词汇到期巩固">
                到期巩固 {clozeDue} 空，按整篇复习。
              </p>
            )}
            {kind === "listening" && (
              <p className="scope-note" aria-label="听记到期巩固">
                到期巩固 {listeningDue} 项，通知按整段复习。
              </p>
            )}
            <button
              className="course-primary"
              disabled={saving || !recordsReady || recordsError}
              onClick={() => onBegin(kind)}
            >
              开始训练
            </button>
          </article>
        ))}
      </div>
      <SentenceExpressionEntry onStart={onStartSentences} />
      <details
        hidden={!recordsReady || recordsError}
        className="reading-goals"
        aria-label="词形分类进度"
      >
        <summary>看看哪类词形还需要练</summary>
        <p>
          每题只看最近一次结果；答错或借助帮助完成的题目，留待独立巩固。
        </p>
        <ul>
          {wordFormCategoryProgress(records).map((item) => (
            <li key={item.id}>
              <strong>{item.label}</strong>
              <span>
                未练 {item.unattempted} · 待巩固 {item.toPractise} ·
                最近未看帮助答对 {item.unassistedCorrect} / {item.total}
              </span>
            </li>
          ))}
        </ul>
        <p aria-label="换句子检验目标">
          换句子检验：已练 {currentWordFormContext.attempted} /{" "}
          {currentWordFormContext.total} 题 · 最近未看帮助答对{" "}
          {currentWordFormContext.unassistedCorrect} 题
        </p>
        <small>
          这里只记录当前{wordFormTasks.length}题，不代表已掌握所有新语境。
        </small>
      </details>
      <section
        hidden={!recordsReady || recordsError}
        className="reading-goals"
        aria-label="阅读练习目标"
      >
        <h2>阅读的小目标</h2>
        <p>每题取最近一次结果，重复练习不叠加数量。</p>
        <ul>
          {readingGoals.map((item) => (
            <li key={item.skill}>
              <strong>{item.label}</strong>
              <span>
                已练 {item.attempted} / {item.total} · 未看帮助答对{" "}
                {item.unassistedCorrect}
              </span>
            </li>
          ))}
        </ul>
        <small>本题库记录用于发现薄弱点，之后还需要用新文章检验。</small>
      </section>
      <details
        hidden={!recordsReady || recordsError}
        className="reading-goals"
        aria-label="简答任务进度"
      >
        <summary>看看简答的小目标</summary>
        <ul>
          {shortAnswerGoals.map((goal) => (
            <li key={goal.id}>
              <strong>{goal.title}</strong>
              <span>
                未答 {goal.unattempted} · 待核对 {goal.needsReview} ·
                借助帮助且事实吻合 {goal.assistedMatched} · 未看帮助且事实吻合{" "}
                {goal.unassistedMatched} / {goal.total}
              </span>
              {goal.pendingQuestions.map((question) => (
                <p key={question.id} style={{ overflowWrap: "anywhere" }}>
                  待核对的问题：<span lang="en">{question.question}</span>
                  <br />
                  我的回答：<span lang="en">{question.answer}</span>
                </p>
              ))}
            </li>
          ))}
        </ul>
        <small>每问只取最近记录。事实吻合不代表语法质量或中考得分。</small>
      </details>
      <details
        hidden={!recordsReady || recordsError}
        className="reading-goals"
        aria-label="写作任务进度"
      >
        <summary>看看写作的小目标</summary>
        <ul>
          {writingGoals.map((goal) => (
            <li key={goal.id}>
              <strong>{goal.title}</strong>
              <span>
                {goal.attempted
                  ? `最近 ${goal.words} 词 · 自评要点 ${goal.checked} / 3 · ${goal.assisted ? "借助帮助" : "未记录额外帮助"}`
                  : "还未留下这题的草稿"}
              </span>
            </li>
          ))}
        </ul>
        <small>每题只看最近一版；词数与内容自评不代表语法或表达质量。</small>
      </details>
      <details
        hidden={!recordsReady || recordsError}
        className="reading-goals"
        aria-label="口头回应自评进度"
      >
        <summary>看看下一次开口可以练什么</summary>
        <ul>
          {oralResponseGoals(records).map((goal) => (
            <li key={goal.id}>
              <strong>{goal.title}</strong>
              <span>
                {goal.attempted
                  ? `最近自评要点 ${goal.checked} / 3 · ${goal.assisted ? "借助句子帮助" : "未记录额外帮助"}`
                  : "还未保存这个情境的自评"}
              </span>
              {goal.attempted && (
                <p>
                  {goal.remaining.length
                    ? `下一次可以试着：${goal.remaining.join("；")}`
                    : "三个要点均已自评勾选，下次试着换一种说法。"}
                </p>
              )}
            </li>
          ))}
        </ul>
        <small>
          每个情境只看最近一次自报；勾选完整也不代表发音、流利度或口试达标。
        </small>
      </details>
      <section hidden={!recordsReady || recordsError} className="history">
        <h2>最近的能力训练</h2>
        {records.length ? (
          records
            .slice(-6)
            .reverse()
            .map((record) => (
              <p key={record.id}>
                {skillNames[record.kind]} ·{" "}
                {record.kind === "oral-response"
                  ? "口头练习自评（非自动评分）"
                  : record.kind === "short-answer"
                    ? record.answerCheck === "matched"
                      ? "参考事实吻合"
                      : "已提交，待核对"
                    : record.correct === null
                      ? "写作已保存"
                      : record.correct
                        ? "首答正确"
                        : "需要巩固"}
                {record.assisted ? " · 使用帮助" : ""} ·{" "}
                {new Date(record.at).toLocaleDateString("zh-CN")}
              </p>
            ))
        ) : (
          <p>完成任务后，这里会留下训练证据。</p>
        )}
      </section>
      <small>原创样例待教学审核，写作反馈覆盖词数与内容自评。</small>
    </>
  );
}
