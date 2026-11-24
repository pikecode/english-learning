"use client";
import { useRef, useState } from "react";
import { listeningNotices } from "../modules/learning/listening";
import { matchesEnglishAnswer } from "../modules/learning/answers";
import { newLearningId } from "../modules/learning/id";
import type { SkillRecord } from "../modules/learning/skills";
export default function NoticeListening({ noticeId, saving, requested, completedPlayback, retryAssisted, onSave, onResult, onNext }: {
  noticeId: string; saving: boolean; requested: boolean; completedPlayback: boolean; retryAssisted: boolean;
  onSave: (records: SkillRecord[]) => Promise<boolean>; onResult: (correct: boolean) => void; onNext: (repeat: boolean) => void;
}) {
  const notice = listeningNotices.find(item => item.id === noticeId)!;
  const [answers, setAnswers] = useState(() => notice.questions.map(() => ""));
  const [assisted, setAssisted] = useState(retryAssisted);
  const [result, setResult] = useState<boolean[] | null>(null);
  const pending = useRef<SkillRecord[] | null>(null);
  const submitting = useRef(false);
  const helpRef = useRef<HTMLDetailsElement | null>(null);
  async function submit() {
    const helped = assisted || helpRef.current?.open === true;
    if (submitting.current || result || !requested || (!completedPlayback && !helped) || answers.some(answer => !answer.trim())) return;
    submitting.current = true;
    try {
      if (helped) setAssisted(true);
      if (pending.current && pending.current[0]?.assisted !== helped) pending.current = null;
      pending.current ??= notice.questions.map((question, index) => ({
        id: newLearningId(), taskId: question.id, kind: "listening", at: new Date().toISOString(),
        correct: matchesEnglishAnswer(answers[index], question.answers), assisted: helped, text: answers[index].trim(),
      }));
      const batch = pending.current;
      if (await onSave(batch)) {
        const results = batch.map(record => record.correct === true);
        setResult(results); onResult(results.every(Boolean));
      }
    } finally { submitting.current = false; }
  }
  return <div className="notice-listening">
    <h2>{notice.title}</h2>
    <p>听一段通知，同时记下三条信息。时间可填数字或英文，另外两空各填一个英文单词；可以重听。</p>
    <details ref={helpRef} hidden={saving} className="learning-help" onToggle={event => { if (event.currentTarget.open && !result && !submitting.current) { setAssisted(true); pending.current = null; } }}>
      <summary>需要帮助，查看文字稿</summary>
      <p lang="en">{notice.sentence}</p><p>{notice.translation}</p>
      <dl className="writing-support-lines">{notice.glossary.map(word => <div key={word.en}><dt lang="en">{word.en}</dt><dd>{word.zh}</dd></div>)}</dl>
    </details>
    <form onSubmit={event => { event.preventDefault(); submit(); }}>
      {notice.questions.map((question, index) => <div key={question.id}>
        <label htmlFor={question.id} lang="en">{question.template}</label>
        <p id={`${question.id}-hint`} className="scope-note">{question.translation}</p>
        <input id={question.id} aria-describedby={`${question.id}-hint`} className="skill-input" autoComplete="off" autoCapitalize="off" spellCheck={false} maxLength={100} value={answers[index]} disabled={saving || result !== null} onChange={event => {
          if (submitting.current) return;
          setAnswers(previous => previous.map((answer, position) => position === index ? event.target.value : answer)); pending.current = null;
        }} />
      </div>)}
      <button disabled={saving || !requested || (!completedPlayback && !assisted) || result !== null || answers.some(answer => !answer.trim())}>提交三条听记</button>
    </form>

    {result && <div className="feedback" role="status">
      <h3>已记录 {result.filter(Boolean).length} / {notice.questions.length} 条正确信息</h3>
      <p>{assisted ? "本轮使用过帮助或纠错，三个回答均按辅助记录。" : "本轮未查看文字稿。"}</p>
      {notice.questions.map((question, index) => <div key={question.id}>
        <p>{result[index] ? "✓ 答对" : "还需巩固"} · <span lang="en">{question.template.replace("____", question.modelAnswer)}</span></p>
        <p>{question.explanation}</p><p>原文依据：<span lang="en">{question.evidence}</span></p>
      </div>)}
      <button onClick={() => onNext(!result.every(Boolean))}>{result.every(Boolean) ? "继续下一项听记" : "看懂了，再练这段通知"}</button>
    </div>}
  </div>;
}
