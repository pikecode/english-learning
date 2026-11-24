"use client";
import { useRef, useState } from "react";
import { checkShortAnswer, shortAnswerPlan } from "../modules/learning/short-answer";
import { newLearningId } from "../modules/learning/id";
import type { SkillRecord } from "../modules/learning/skills";
export default function ShortAnswerTraining({ records, saving, onSave }: { records: SkillRecord[]; saving: boolean; onSave: (record: SkillRecord) => Promise<boolean> }) {
  const [plan] = useState(() => shortAnswerPlan(records));
  const [roundId] = useState(() => plan.roundId ?? newLearningId());
  const [index, setIndex] = useState(plan.index);
  const [submitted, setSubmitted] = useState(plan.submitted);
  const [answer, setAnswer] = useState("");
  const [assisted, setAssisted] = useState(false);
  const [result, setResult] = useState<"matched" | "needs-review" | null>(null);
  const [finished, setFinished] = useState(false);
  const pending = useRef<SkillRecord | null>(null);
  const submitting = useRef(false);
  const helpRef = useRef<HTMLDetailsElement | null>(null);
  const task = plan.task, question = task.questions[index];
  async function submit() {
    if (submitting.current || result || !answer.trim()) return;
    submitting.current = true;
    try {
      const helped = assisted || helpRef.current?.open === true;
      if (helped) setAssisted(true);
      if (pending.current && pending.current.assisted !== helped) pending.current = null;
      const check = checkShortAnswer(question.answers, answer);
      pending.current ??= { id: newLearningId(), at: new Date().toISOString(), kind: "short-answer", taskId: task.id, questionId: question.id, roundId, answerCheck: check, correct: check === "matched" ? true : null, assisted: helped, text: answer.trim() };
      const record = pending.current;
      if (await onSave(record)) { setSubmitted(previous => [...previous, record]); setResult(check); }
    } finally { submitting.current = false; }
  }
  function next() {
    if (index + 1 === task.questions.length) { setFinished(true); return; }
    setIndex(index + 1); setAnswer(""); setAssisted(false); setResult(null); pending.current = null;
  }
  return <div className="short-answer-training">
    <h2>{task.title}</h2>
    <p>用英语词组或简短句子回答，不必照抄参考答案。</p>
    <div className="short-answer-passage" lang="en">{task.sentences.map(sentence => <p key={sentence.en}>{sentence.en}</p>)}</div>
    {finished ? <div className="feedback" role="status"><h3>这篇的三个回答已保存</h3><p>与参考事实一致 {submitted.filter(record => record.answerCheck === "matched").length} 题，待核对 {submitted.filter(record => record.answerCheck === "needs-review").length} 题。</p><p>事实核对不代表语法评分或中考得分。返回能力训练后可以继续下一篇。</p></div> : <div key={question.id}>
      <p className="eyebrow">问题 {index + 1} / {task.questions.length}{plan.submitted.length > 0 ? " · 已恢复本篇进度" : ""}</p>
      <form onSubmit={event => { event.preventDefault(); submit(); }}>
        <label htmlFor="short-answer-input" lang="en">{question.question}</label>
        <textarea id="short-answer-input" rows={2} maxLength={400} value={answer} disabled={saving || result !== null} onChange={event => { if (submitting.current) return; pending.current = null; setAnswer(event.target.value); }} />
        {!result && <button disabled={saving || !answer.trim()}>提交并核对事实</button>}
      </form>
      <details ref={helpRef} hidden={saving} className="learning-help" onToggle={event => { if (event.currentTarget.open && !result && !submitting.current) { setAssisted(true); pending.current = null; } }}>
        <summary>看不懂，先看中文和词义</summary>
        <p>{question.translation}</p>
        {task.sentences.map(sentence => <p key={sentence.en}>{sentence.zh}</p>)}
        <dl className="writing-support-lines">{task.glossary.map(word => <div key={word.en}><dt lang="en">{word.en}</dt><dd>{word.zh}</dd></div>)}</dl>
      </details>
      {result && <div className="feedback" role="status"><h3>{result === "matched" ? "与参考事实一致" : "答案已保存，待核对"}</h3>
        <p>{result === "matched" ? "这次表达与收录的事实答案吻合，尚未评价整句语法。" : "合理改写可能尚未收录，请对照原文和参考答案，不据此判错。"}{assisted ? " 本题使用过帮助。" : ""}</p>
        <p>参考答案：<span lang="en">{question.modelAnswer}</span></p><div aria-label="简答原文依据">{(question.evidenceSentences ?? [question.evidenceSentence]).map(index => <p key={index}>第 {index + 1} 句：<span lang="en">{task.sentences[index].en}</span></p>)}</div><p>{question.explanation}</p>
        <button onClick={next}>{index + 1 === task.questions.length ? "完成本篇" : "继续下一问"}</button>
      </div>}
    </div>}
    {submitted.length > 0 && <details><summary>查看本篇已提交的回答</summary>{submitted.map(record => { const item=task.questions.find(q => q.id === record.questionId); return <div key={record.id}><p lang="en">{item?.question}</p><p>我的回答：{record.text}</p><p>{record.answerCheck === "matched" ? "与参考事实一致" : "待核对"}{record.assisted ? " · 使用帮助" : " · 未使用帮助"}</p><p>参考答案：{item?.modelAnswer}</p></div>; })}</details>}
  </div>;
}
