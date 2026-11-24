import { lessons } from "../modules/learning/content";
import { createQuestionVersion, questionVersionId } from "../modules/learning/question-evidence";
import type { Attempt, State } from "../modules/learning/progress";
import GrammarConfidence from "./grammar-confidence";
import type { ReviewConfidence } from "../modules/learning/grammar-confidence";

export default function GrammarHistory({ attempt, versions, confidence, onConfidence, saving }: { attempt: Attempt; versions: State["questionVersions"]; confidence?: ReviewConfidence[]; onConfidence: (event: ReviewConfidence) => Promise<boolean>; saving: boolean }) {
  const lesson = lessons.find(item => item.id === attempt.lessonId);
  const current = new Set(lesson ? [...lesson.practice, ...lesson.review].map(question => questionVersionId(createQuestionVersion(lesson.id, lesson.title, question))) : []);
  const firstVersion = attempt.responses?.[0] && versions?.[attempt.responses[0][1]];
  return <li className="grammar-attempt">
    <div className="grammar-attempt-heading"><span>{lesson?.title ?? firstVersion?.lessonTitle ?? "历史课程"} · {{ diagnostic: "诊断", practice: "练习", review: "复测" }[attempt.mode]}</span>
      <span>{attempt.correct}/{attempt.total} 正确 · {attempt.hinted ? "使用过提示 · " : ""}{new Date(attempt.at).toLocaleDateString("zh-CN")}</span></div>
    {attempt.responses?.length ? <details className="grammar-response-history"><summary>查看逐题记录 · {attempt.responses.length}/{attempt.total} 题</summary>
      {attempt.responses.length < attempt.total && <p>这条早期记录只保留了部分题目明细，其余题目的选择和帮助情况未知。</p>}
      {attempt.responses.map(([index, id, choice, help, elapsed]) => {
        const version = versions?.[id];
        if (!version) return <p role="alert" key={index}>本题版本暂时无法读取，请先核对备份。</p>;
        const question = version.question, correct = choice === question.answer;
        return <article className="grammar-response" key={index}>
          <p className="scope-note">第{index + 1}题 · {version.lessonTitle}{!current.has(id) ? " · 保留当时题目版本" : ""}</p>
          <p lang="en">{question.prompt}</p>{question.translation && <p>{question.translation}</p>}
          <p>{choice === null ? "本题跳过，未作答" : <>你的选择：<span lang="en">{question.choices[choice]}</span></>}</p>
          <p>参考答案：<span lang="en">{question.choices[question.answer]}</span></p>
          <p>{choice === null ? "尚未检查会不会" : correct ? help ? "借助帮助答对" : "本次独立答对" : "本次未答对"} · {help ? "使用过帮助" : "未使用帮助"}</p>
          {question.explanation && <p>{question.explanation}</p>}
          <small>{elapsed === null ? "本题用时未记录" : elapsed >= 3600000 ? "本题可见页面时间至少60分钟（记录上限）" : elapsed < 1000 ? "本题可见页面时间不足1秒" : `本题可见页面时间约${Math.round(elapsed / 1000)}秒`}</small>
          {choice !== null && <GrammarConfidence attemptId={attempt.id} index={index} events={confidence} onSave={onConfidence} saving={saving} />}
        </article>;
      })}
      <small>保留的是这次作答事实，不等于已经稳定掌握。用时记录到确认答案时，不含保存等待，也不代表实际思考时间。</small>
    </details> : <small>这条记录未保留逐题明细。</small>}
  </li>;
}
