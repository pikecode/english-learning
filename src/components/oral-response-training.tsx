"use client";
import { useEffect, useRef, useState } from "react";
import { oralResponseTasks } from "../modules/learning/oral-response";
import { newLearningId } from "../modules/learning/id";
import { claimLearningAudio, listenForOtherAudio } from "../modules/learning/audio-control";
import type { SkillRecord } from "../modules/learning/skills";

export default function OralResponseTraining({ taskId, saving, onSave, onNext }: {
  taskId: string; saving: boolean; onSave: (record: SkillRecord) => Promise<boolean>; onNext: () => void;
}) {
  const task = oralResponseTasks.find(item => item.id === taskId)!;
  const [started, setStarted] = useState(false), [elapsed, setElapsed] = useState(0);
  const [covered, setCovered] = useState([false, false, false]), [note, setNote] = useState("");
  const [assisted, setAssisted] = useState(false), [saved, setSaved] = useState(false);
  const [speaking, setSpeaking] = useState(false), [message, setMessage] = useState("");
  const startAt = useRef(0), alive = useRef(true), submitting = useRef(false), speechRun = useRef(0);
  const speechOwned = useRef(false);
  const speechTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const help = useRef<HTMLDetailsElement | null>(null);
  const pending = useRef<{ signature: string; record: SkillRecord } | null>(null);
  function stopSpeech() {
    speechRun.current++;
    if (speechTimer.current) clearTimeout(speechTimer.current);
    if (speechOwned.current) { speechOwned.current = false; try { window.speechSynthesis?.cancel(); } catch { /* Text remains available. */ } }
    if (alive.current) setSpeaking(false);
  }
  useEffect(() => {
    alive.current = true;
    const remove = listenForOtherAudio("skills", stopSpeech);
    return () => { alive.current = false; stopSpeech(); remove(); };
  }, []);
  useEffect(() => {
    if (!started || saved) return;
    const timer = setInterval(() => setElapsed(Math.min(600, Math.floor((Date.now() - startAt.current) / 1000))), 1000);
    return () => clearInterval(timer);
  }, [started, saved]);
  function readQuestion() {
    if (speaking) { stopSpeech(); return; }
    stopSpeech(); setMessage("");
    if (!("speechSynthesis" in window) || typeof SpeechSynthesisUtterance === "undefined") {
      setMessage("设备朗读暂不可用，直接看英文问题练习即可。"); return;
    }
    try {
      claimLearningAudio("skills");
      const run = speechRun.current;
      const utterance = new SpeechSynthesisUtterance(task.question);
      utterance.lang = "en-GB"; utterance.rate = 0.85;
      const voices = window.speechSynthesis.getVoices();
      utterance.voice = voices.find(voice => voice.lang === "en-GB") ?? voices.find(voice => /^en[-_]/i.test(voice.lang)) ?? null;
      const finish = (failed: boolean) => {
        if (!alive.current || run !== speechRun.current) return;
        stopSpeech();
        if (failed) setMessage("设备朗读未完成，直接看英文问题练习或稍后重听。");
      };
      utterance.onend = () => finish(false); utterance.onerror = () => finish(true);
      speechTimer.current = setTimeout(() => finish(true), 20000);
      speechOwned.current = true; setSpeaking(true); window.speechSynthesis.speak(utterance);
    } catch { stopSpeech(); setMessage("设备朗读暂不可用，直接看英文问题练习即可。"); }
  }
  async function submit() {
    if (!started || saved || saving || submitting.current) return;
    submitting.current = true; stopSpeech();
    try {
      const helped = assisted || help.current?.open === true;
      if (helped) setAssisted(true);
      const signature = JSON.stringify([taskId, covered, note, helped]);
      if (pending.current?.signature !== signature) pending.current = { signature, record: {
        id: newLearningId(), kind: "oral-response", taskId, at: new Date().toISOString(), correct: null,
        assisted: helped, selfReported: true, practiceSeconds: Math.min(600, Math.max(0, Math.floor((Date.now() - startAt.current) / 1000))),
        contentChecklist: [...covered], text: note.trim(),
      } };
      if (await onSave(pending.current.record) && alive.current) setSaved(true);
    } finally { submitting.current = false; }
  }
  return <div className="oral-response-training">
    <h2>{task.title}</h2><p>{task.context}</p><p className="reading-text" lang="en">{task.question}</p>
    {!saved && <button type="button" className="text-button" disabled={saving} onClick={readQuestion}>{speaking ? "停止朗读问题" : "听问题（设备朗读）"}</button>}
    {message && <p role="status">{message}</p>}
    <details ref={help} hidden={saving} className="learning-help reading-help" onToggle={event => { if (event.currentTarget.open && !saved && !submitting.current) { setAssisted(true); pending.current = null; } }}>
      <summary>不知道怎么说，先看中文和句子支架</summary>
      <p>{task.translation}</p>{task.frames.map(frame => <p key={frame.en}><span lang="en">{frame.en}</span> · {frame.zh}</p>)}
      <p>一种回应示例：<span lang="en">{task.model}</span></p><p>{task.modelTranslation}</p><p>可以说不同的内容，示例不是唯一答案。</p>
    </details>
    {!started ? <button onClick={() => { stopSpeech(); startAt.current = Date.now(); setStarted(true); }}>开始口头练习</button> : saved ? <div className="feedback" role="status">
      <h3>这次口头练习自评已保存</h3><p>你自评完成了 {covered.filter(Boolean).length} / 3 个回应要点。{assisted ? "本次使用过句子帮助。" : "本次未记录额外句子帮助。"}</p><p>这是自报练习，不表示发音、流利度或中考评分。</p><button onClick={onNext}>继续下一个口头情境</button>
    </div> : <>
      <p>先开口说一两句，再勾选自己做到的要点。</p><p className="scope-note">页面计时 {elapsed} 秒，最多显示10分钟；不是检测到的说话时长。</p>
      <fieldset disabled={saving}><legend>说完后，自己回顾</legend>{task.checklist.map((label, index) => <label key={label}><input type="checkbox" checked={covered[index]} onChange={event => { if (!submitting.current) setCovered(previous => previous.map((value, position) => position === index ? event.target.checked : value)); }} />{label}</label>)}</fieldset>
      <label htmlFor="oral-outline">我的简短提纲（可选）</label><textarea id="oral-outline" rows={3} maxLength={400} disabled={saving} value={note} onChange={event => { if (!submitting.current) setNote(event.target.value); }} />
      <button disabled={saving} onClick={() => void submit()}>我说完了，记录这次自评</button>
    </>}
    <p className="scope-note">本练习不录音、不自动评口语分数；只有主动保存的自评会进入学习记录。</p>
  </div>;
}
