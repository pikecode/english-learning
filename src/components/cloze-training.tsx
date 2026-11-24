"use client";
import { useRef, useState } from "react";
import { clozeTexts, clozeMatches, completedClozeSentence } from "../modules/learning/cloze";
import { newLearningId } from "../modules/learning/id";
import type { SkillRecord } from "../modules/learning/skills";
export default function ClozeTraining({ textId, saving, retryAssisted, onSave, onResult, onNext }: {
  textId: string; saving: boolean; retryAssisted: boolean; onSave: (records: SkillRecord[]) => Promise<boolean>; onResult: (correct: boolean) => void; onNext: (repeat: boolean) => void;
}) {
  const text = clozeTexts.find(item => item.id === textId)!;
  const [answers, setAnswers] = useState(() => text.blanks.map(() => ""));
  const [assisted, setAssisted] = useState(retryAssisted);
  const [result, setResult] = useState<boolean[] | null>(null);
  const pending = useRef<SkillRecord[] | null>(null);
  const submitting = useRef(false);
  const helpRef = useRef<HTMLDetailsElement | null>(null);
  const duplicate = text.mode === "word-pool" && new Set(answers.filter(Boolean)).size !== answers.filter(Boolean).length;
  function change(index: number, value: string) { if (submitting.current) return; pending.current = null; setAnswers(previous => previous.map((answer, position) => position === index ? value : answer)); }
  async function submit() {
    if (submitting.current || result || duplicate || answers.some(answer => !answer.trim())) return;
    submitting.current = true;
    try {
      const helped = assisted || helpRef.current?.open === true;
      if (helped) setAssisted(true);
      if (pending.current && pending.current[0]?.assisted !== helped) pending.current = null;
      pending.current ??= text.blanks.map((blank, index) => ({ id: newLearningId(), kind: "cloze", taskId: blank.id, at: new Date().toISOString(), text: answers[index].trim(), correct: clozeMatches(blank, answers[index]), assisted: helped }));
      const batch = pending.current;
      if (await onSave(batch)) { const values = batch.map(record => record.correct === true); setResult(values); onResult(values.every(Boolean)); }
    } finally { submitting.current = false; }
  }
  return <div className="cloze-training">
    <p className="eyebrow">{text.mode === "word-pool" ? "读整篇，选合适的词" : "结合上下文和首字母填词"}</p>
    <h2 lang="en">{text.title}</h2>
    <p>{text.mode === "word-pool" ? "五个词填四个空，每词最多用一次，有一个多余词。" : "可填完整单词，也可只填首字母后面的部分。首字母是本题给出的线索。"}</p>
    <details ref={helpRef} hidden={saving} className="learning-help reading-help" onToggle={event => { if (event.currentTarget.open && !result && !submitting.current) { setAssisted(true); pending.current = null; } }}>
      <summary>看不懂，查看中文和词义</summary>
      <h3>{text.titleTranslation}</h3>
      {text.sentences.map(sentence => <p key={sentence.en}>{sentence.zh}</p>)}
      <dl className="writing-support-lines">{[...text.wordPool, ...text.glossary].map(word => <div key={word.en}><dt lang="en">{word.en}</dt><dd>{word.zh}</dd></div>)}</dl>
    </details>
    {text.mode === "word-pool" && <p className="cloze-word-pool" lang="en">{text.wordPool.map(word => word.en).join(" · ")}</p>}
    <article className="reading-text" aria-label="填空语篇"><ol>{text.sentences.map((sentence, index) => <li key={index} lang="en">{sentence.en.replace(/\{\{([^}]+)\}\}/g, (_, id) => { const position = text.blanks.findIndex(blank => blank.id === id); return `(${position + 1}) ${text.blanks[position].initial}____`; })}</li>)}</ol></article>
    <form onSubmit={event => { event.preventDefault(); submit(); }}>
      {text.blanks.map((blank, index) => <div key={blank.id}>
        <label htmlFor={blank.id}>第 {index + 1} 空{blank.initial ? `（首字母 ${blank.initial}）` : ""}</label>
        {text.mode === "word-pool" ? <select id={blank.id} value={answers[index]} disabled={saving || result !== null} onChange={event => change(index, event.target.value)}><option value="">选择一个词</option>{text.wordPool.map(word => <option key={word.en} value={word.en}>{word.en}</option>)}</select> : <input id={blank.id} className="skill-input" autoComplete="off" autoCapitalize="off" spellCheck={false} maxLength={100} value={answers[index]} disabled={saving || result !== null} onChange={event => change(index, event.target.value)} />}
      </div>)}
      {duplicate && <p role="status">每个词最多使用一次，请调整重复选择。</p>}
      <button disabled={saving || result !== null || duplicate || answers.some(answer => !answer.trim())}>提交本篇四个答案</button>
    </form>
    {result && <div className="feedback" role="status"><h3>本篇答对 {result.filter(Boolean).length} / {text.blanks.length} 空</h3><p>{assisted ? "本篇借助了帮助或纠错，下次再试着独立完成。" : "本篇未额外查看中文和词义帮助。"}</p>
      {text.blanks.map((blank, index) => <div key={blank.id}><p>第 {index + 1} 空 · {result[index] ? "答对" : "还需巩固"}：<strong lang="en">{blank.modelAnswer}</strong></p><p>{blank.explanation}</p><p>原文依据：<span lang="en">{completedClozeSentence(text, blank.evidenceSentence)}</span></p></div>)}
      <button onClick={() => onNext(!result.every(Boolean))}>{result.every(Boolean) ? "继续下一篇词汇练习" : "看懂了，再练这篇"}</button>
    </div>}
  </div>;
}
