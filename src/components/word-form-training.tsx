"use client";
import { useRef, useState } from "react";
import { wordFormTasks } from "../modules/learning/word-form";
import { matchesEnglishAnswer } from "../modules/learning/answers";
import { newLearningId } from "../modules/learning/id";
import type { SkillRecord } from "../modules/learning/skills";
export default function WordFormTraining({ reason, taskId, saving, retryAssisted, onSave, onResult, onNext }: {
  reason: string; taskId: string; saving: boolean; retryAssisted: boolean; onSave: (record: SkillRecord) => Promise<boolean>; onResult: (correct: boolean) => void; onNext: (repeat: boolean) => void;
}) {
  const task = wordFormTasks.find(item => item.id === taskId)!;
  const [answer, setAnswer] = useState("");
  const [assisted, setAssisted] = useState(retryAssisted);
  const [result, setResult] = useState<boolean | null>(null);
  const pending = useRef<SkillRecord | null>(null), submitting = useRef(false);
  const help = useRef<HTMLDetailsElement | null>(null);
  async function submit() {
    if (submitting.current || result !== null || !answer.trim()) return;
    submitting.current = true;
    try {
      const helped = assisted || help.current?.open === true;
      if (helped) setAssisted(true);
      if (pending.current && pending.current.assisted !== helped) pending.current = null;
      pending.current ??= { id: newLearningId(), kind: "word-form", taskId, at: new Date().toISOString(), text: answer.trim(), correct: matchesEnglishAnswer(answer, task.answers), assisted: helped };
      const record = pending.current;
      if (await onSave(record)) { setResult(record.correct === true); onResult(record.correct === true); }
    } finally { submitting.current = false; }
  }
  return <div className="word-form-task">
    <p className="scope-note" aria-label="本题安排">{reason}</p>
    <p>填一个词，也可能保持原形。</p>
    {task.stage === "context-check" && <p className="eyebrow">换个句子，重新判断</p>}
    <p>给定词：<strong lang="en">{task.baseWord}</strong> · {task.baseMeaning}</p>
    <details ref={help} hidden={saving} className="learning-help reading-help" onToggle={event => { if (event.currentTarget.open && result === null && !submitting.current) { setAssisted(true); pending.current = null; } }}>
      <summary>看不懂，先看句意和词形提示</summary><p>{task.translation}</p><p>{task.explanation}</p><p lang="en">{task.baseWord} → {task.modelAnswer}</p>
    </details>
    <p className="reading-text" lang="en">{task.template}</p>
    <form onSubmit={event => { event.preventDefault(); void submit(); }}>
      <label htmlFor="word-form-answer">英语词形</label>
      <input id="word-form-answer" className="skill-input" autoComplete="off" autoCapitalize="off" spellCheck={false} maxLength={100} value={answer} disabled={saving || result !== null} onChange={event => { if (!submitting.current) { setAnswer(event.target.value); pending.current = null; } }} />
      <button disabled={saving || result !== null || !answer.trim()}>检查并保存</button>
    </form>
    {result !== null && <div className="feedback" role="status"><h3>{result ? "这次用对了" : "看懂变化，再试一次"}</h3><p lang="en">{task.template.replace("____", task.modelAnswer)}</p><p>{task.explanation}</p><p>{assisted ? "这次借助了提示或纠错，下次再独立试试。" : "这次未额外查看句意和词形提示。"}</p><button onClick={() => onNext(!result)}>{result ? "继续下一题" : "看懂了，再练这题"}</button></div>}
  </div>;
}
