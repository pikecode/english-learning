"use client";
import { claimLearningAudio, listenForOtherAudio } from "../modules/learning/audio-control";
import { newLearningId } from "../modules/learning/id";
import { localOwner } from "../modules/storage/identity";
import {
  writeLearningItem,
  removeLearningItem,
} from "../modules/storage/learning-store";
import SentenceExpressionTraining, { SentenceExpressionEntry } from "./sentence-expression-training";
import WordFormTraining from "./word-form-training";
import { wordFormTasks, wordFormProgress, wordFormCategoryProgress, wordFormContextProgress, nextWordFormTask } from "../modules/learning/word-form";
import ClozeTraining from "./cloze-training";
import { clozeTasks, clozeProgress, clozeRecommendation } from "../modules/learning/cloze";
import NoticeListening from "./notice-listening";
import { listeningProgress, listeningRecommendation } from "../modules/learning/listening";
import { latestWritingRecord, writingProgress, writingWordCount } from "../modules/learning/writing";
import OralResponseTraining from "./oral-response-training";
import { oralResponseTasks, oralResponseProgress, oralResponseGoals } from "../modules/learning/oral-response";
import WritingStarter from "./writing-starter";
import { WritingSavedReview, WritingVersionHistory } from "./writing-review";
import ReadingMaterial from "./reading-material";
import { readingRecommendation, readingProgress, readingTexts } from "../modules/learning/reading";
import ShortAnswerTraining from "./short-answer-training";
import { shortAnswerTasks, shortAnswerProgress } from "../modules/learning/short-answer";
import { useEffect, useRef, useState } from "react";
import {
  readSkillRecordsStrict,
  appendSkillRecord,
  nextSkillTaskIndex,
  type SkillKind,
  type SkillRecord,
} from "../modules/learning/skills";
import {
  listeningTasks,
  readingTasks,
  writingTasks,
} from "../modules/learning/skill-content";
import { matchesEnglishAnswer } from "../modules/learning/answers";
const storageKey = "english-skills-v1";
const names = {
  cloze: "语篇选词与首字母",
  "word-form": "单词形式练习",
  listening: "听记关键信息",
  reading: "图表与短文阅读",
  "short-answer": "短文阅读简答",
  writing: "英文消息写作",
  "oral-response": "口头回应练习",
};
export default function SkillsTraining({
  onActiveChange, entryRequest, onDailyClose,
}: {
  onActiveChange: (active: boolean) => void;
  entryRequest?: { kind: SkillKind; id: number } | null;
  onDailyClose?: () => void;
}) {
  const [sentenceMode, setSentenceMode] = useState(false);
  const [records, setRecords] = useState<SkillRecord[]>([]);
  const [recordsReady, setRecordsReady] = useState(false);
  const [recordsError, setRecordsError] = useState(false);
  const [saving, setSaving] = useState(false);
  const [savedWritingSignature, setSavedWritingSignature] = useState<string | null>(null);
  const savingRef = useRef(false);
  const alive = useRef(true);
  const owner = useRef("guest");
  const generation = useRef(0);
  const lockAbort = useRef<AbortController | null>(null);
  const pendingSingle = useRef<SkillRecord | null>(null);
  const restoredWritingAssisted = useRef(false);
  const pendingWriting = useRef<{ signature: string; record: SkillRecord } | null>(null);
  const [taskIndex, setTaskIndex] = useState(0);
  const [active, setActive] = useState<SkillKind | null>(null);
  const [answer, setAnswer] = useState("");
  const [choice, setChoice] = useState<number | null>(null);
  const [taskRun, setTaskRun] = useState(0);
  const [clozeReason, setClozeReason] = useState("");
  const [listeningReason, setListeningReason] = useState('');
  const [readingReason, setReadingReason] = useState("");
  const [wordFormReason, setWordFormReason] = useState("");
  const [result, setResult] = useState<boolean | null>(null);
  const [assisted, setAssisted] = useState(false);
  const [plays, setPlays] = useState(0);
  const [heard, setHeard] = useState(false);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const [writing, setWriting] = useState("");
  const [covered, setCovered] = useState<boolean[]>([false, false, false]);
  const [draftRestored, setDraftRestored] = useState(false);
  const audio = useRef<HTMLAudioElement | null>(null);
  const playbackId = useRef(0);
  const playbackTimeout = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => {
    alive.current = true;
    try { owner.current = localOwner(); } catch { setRecordsError(true); }
    return () => {
      alive.current = false;
      generation.current++;
      lockAbort.current?.abort();
      playbackId.current++;
      audio.current?.pause();
      if (playbackTimeout.current) clearTimeout(playbackTimeout.current);
    };
  }, []);
  useEffect(() => {
    if (active) return;
    const refresh = () => {
      try { setRecords(readSkillRecordsStrict(localStorage.getItem(storageKey))); setRecordsError(false); }
      catch { setRecordsError(true); }
      finally { setRecordsReady(true); }
    };
    refresh();
    window.addEventListener("storage", refresh);
    window.addEventListener("english-learning-change", refresh);
    return () => { window.removeEventListener("storage", refresh); window.removeEventListener("english-learning-change", refresh); };
  }, [active]);
  const consumedEntry = useRef<number | null>(null);
  useEffect(() => {
    if (!entryRequest || consumedEntry.current === entryRequest.id || !recordsReady || recordsError) return;
    consumedEntry.current = entryRequest.id;
    begin(entryRequest.kind);
  }, [entryRequest, recordsReady, recordsError]);
  function exportRawRecords() {
    try {
      const raw = localStorage.getItem(storageKey);
      if (raw === null) { setNotice("当前未找到原始训练记录。"); return; }
      const url = URL.createObjectURL(new Blob([JSON.stringify({ version: 1, kind: "unverified-skill-records", exportedAt: new Date().toISOString(), raw }, null, 2)], { type: "application/json" }));
      const link = document.createElement("a");
      link.href = url; link.download = `english-skills-recovery-${new Date().toISOString().slice(0,10)}.json`; link.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      setNotice("原始训练记录已导出，可保留文件核对。");
    } catch { setNotice("原始训练记录无法导出，请检查浏览器存储设置。"); }
  }
  useEffect(() => {
    onActiveChange(active !== null || sentenceMode);
    return () => onActiveChange(false);
  }, [active, sentenceMode, onActiveChange]);
  useEffect(() => listenForOtherAudio("skills", stopAudio), []);
  function stopAudio() {
    playbackId.current++;
    audio.current?.pause();
    if (playbackTimeout.current) clearTimeout(playbackTimeout.current);
    setBusy(false);
  }
  function begin(kind: SkillKind, repeat = false) {
    if (!recordsReady || recordsError) return;
    let current: SkillRecord[];
    try {
      if (localOwner() !== owner.current) { setNotice("学习账号已变化，请刷新后重新进入训练。"); return; }
      current = readSkillRecordsStrict(localStorage.getItem(storageKey)); setRecords(current);
    }
    catch { setRecordsError(true); return; }
    stopAudio();
    generation.current++;
    lockAbort.current?.abort();
    pendingSingle.current = null;
    pendingWriting.current = null;
    restoredWritingAssisted.current = false;
    setSavedWritingSignature(null);
    setTaskRun((value) => value + 1);
    const clozeNext = clozeRecommendation(current);
    if (kind === "cloze") setClozeReason(repeat ? "看懂上下文后再练这一篇，本次记为纠错练习。" : clozeNext.reason);
    const listeningNext = listeningRecommendation(current, listeningTasks);
    if (kind === 'listening') setListeningReason(repeat ? '看懂文字稿后再听这一组，本次记为纠错练习。' : listeningNext.reason);
    const readingNext = readingRecommendation(current, readingTasks);
    if (kind === "reading") setReadingReason(repeat ? "看懂原文依据后再练这题，本次记为纠错练习。" : readingNext.reason);
    const wordFormNext = nextWordFormTask(current);
    if (kind === "word-form") setWordFormReason(repeat ? "看懂变化后再试一次；这次会记为纠错练习。" : wordFormNext.reason);
    const count = current.filter((record) => record.kind === kind).length;
    if (!repeat)
      setTaskIndex(
        kind === "word-form" ? wordFormNext.index : kind === "reading" ? readingNext.index : kind === "listening" ? listeningNext.index : kind === "cloze" ? clozeNext.index : kind === "oral-response" ? nextSkillTaskIndex(current, "oral-response", oralResponseTasks) : kind === "writing" ? nextSkillTaskIndex(current, "writing", writingTasks) : count %
          {
            listening: listeningTasks.length,
            reading: readingTasks.length,
            "short-answer": shortAnswerTasks.length,
            writing: writingTasks.length,
            "oral-response": oralResponseTasks.length,
            cloze: clozeTasks.length,
            "word-form": wordFormTasks.length,
          }[kind],
      );
    setActive(kind);
    setWriting("");
    setCovered([false, false, false]);
    setDraftRestored(false);
    setAnswer("");
    setChoice(null);
    setResult(null);
    setAssisted(repeat);
    setPlays(0); setHeard(false);
    setNotice("");
    window.scrollTo({ top: 0 });
  }
  const listeningTask = listeningTasks[taskIndex % listeningTasks.length];
  const readingTask = readingTasks[taskIndex % readingTasks.length];
  const writingTask = writingTasks[taskIndex % writingTasks.length];
  const taskId =
    active === "listening"
      ? listeningTask.id
      : active === "reading"
        ? readingTask.id
        : active === "oral-response" ? oralResponseTasks[taskIndex % oralResponseTasks.length].id : active === "word-form" ? wordFormTasks[taskIndex % wordFormTasks.length].id : active === "cloze" ? clozeTasks[taskIndex % clozeTasks.length].id : writingTask.id;
  async function saveMany(additions: SkillRecord[]): Promise<boolean> {
    if (!active || savingRef.current || !additions.length) return false;
    const run = generation.current, expectedOwner = owner.current;
    const controller = new AbortController();
    lockAbort.current = controller;
    savingRef.current = true;
    setSaving(true);
    setNotice("");
    const timeout = setTimeout(() => controller.abort(), 5000);
    try {
      const batch = readSkillRecordsStrict(JSON.stringify(additions));
      const write = () => {
        if (!alive.current || generation.current !== run || localOwner() !== expectedOwner)
          throw new Error("学习账号或任务已变化，本次未保存。");
        let raw = localStorage.getItem(storageKey);
        try { readSkillRecordsStrict(raw); } catch (error) { setRecordsError(true); throw error; }
        let next: SkillRecord[] = [];
        for (const record of batch) { next = appendSkillRecord(raw, record); raw = JSON.stringify(next); }
        writeLearningItem(storageKey, JSON.stringify(next));
        return next;
      };
      const next = navigator.locks
        ? await navigator.locks.request(`english-skills:${expectedOwner}`, { signal: controller.signal }, write)
        : write();
      if (!alive.current || generation.current !== run || localOwner() !== expectedOwner) return false;
      setRecords(next); setRecordsError(false); setNotice("训练记录已保存。"); return true;
    } catch {
      if (alive.current && generation.current === run) setNotice("本次记录尚未保存，请重试；当前输入仍在本页。");
      return false;
    } finally {
      clearTimeout(timeout);
      if (lockAbort.current === controller) lockAbort.current = null;
      savingRef.current = false;
      if (alive.current) setSaving(false);
    }
  }
  function save(record: SkillRecord): Promise<boolean> { return saveMany([record]); }

  function usedHelp() {
    return assisted || (active === "writing" && restoredWritingAssisted.current) || Boolean(document.querySelector(".skills-section .workspace details.learning-help[open]"));
  }
  async function submit(correct: boolean) {
    if (savingRef.current || result !== null || !active) return;
    const helped = usedHelp();
    if (helped) setAssisted(true);
    if (pendingSingle.current && pendingSingle.current.assisted !== helped) pendingSingle.current = null;
    pendingSingle.current ??= {
      id: newLearningId(),
      kind: active,
      taskId,
      at: new Date().toISOString(),
      correct,
      assisted: helped,
      text: active === "listening" ? answer : undefined,
    };
    if (await save(pendingSingle.current)) { stopAudio(); setResult(correct); }
  }
  function play() {
    claimLearningAudio("skills");
    stopAudio();
    setNotice("");
    setBusy(true);
    const token = playbackId.current;
    const player = new Audio(listeningTask.audio);
    audio.current = player;
    const failed = () => {
      if (token !== playbackId.current) return;
      stopAudio();
      setNotice("音频播放未完成，请重试或查看文字稿学习。");
    };
    player.onended = () => {
      if (token === playbackId.current) {
        if (playbackTimeout.current) clearTimeout(playbackTimeout.current);
        setBusy(false); setHeard(true);
      }
    };
    player.onerror = failed;
    playbackTimeout.current = setTimeout(failed, listeningTask.noticeId ? 60000 : 20000);
    setPlays(plays + 1);
    void player.play().catch(failed);
  }
  const oralProgress = oralResponseProgress(records);
  const shortAnswerGoals = shortAnswerProgress(records);
  const shortAnswerTotals = shortAnswerGoals.reduce((total, goal) => ({ total: total.total + goal.total, attempted: total.attempted + goal.attempted, matched: total.matched + goal.unassistedMatched, pending: total.pending + goal.needsReview }), { total: 0, attempted: 0, matched: 0, pending: 0 });
  const readingGoals = readingProgress(records, readingTasks);
  const readingTotals = readingGoals.reduce((total, goal) => ({ attempted: total.attempted + goal.attempted, independent: total.independent + goal.unassistedCorrect }), { attempted: 0, independent: 0 });
  const readingDue = readingRecommendation(records, readingTasks).dueCount;
  const currentWordFormContext = wordFormContextProgress(records);
  const currentWordFormProgress = wordFormProgress(records);
  const clozeDue = clozeRecommendation(records).dueCount;
  const currentClozeProgress = clozeProgress(records);
  const listeningDue = listeningRecommendation(records, listeningTasks).dueCount;
  const currentListeningProgress = listeningProgress(records, listeningTasks);
  const wordCount = writingWordCount(writing);
  const writingSignature = JSON.stringify({ taskId: writingTask.id, text: writing, checklist: covered, assisted });
  async function saveWriting() {
    if (savingRef.current || !writing.trim()) return;
    const helped = usedHelp();
    if (helped) setAssisted(true);
    const signature = JSON.stringify({ taskId: writingTask.id, text: writing, checklist: covered, assisted: helped });
    if (signature === savedWritingSignature) return;
    if (pendingWriting.current?.signature !== signature) pendingWriting.current = { signature, record: {
      id: newLearningId(), kind: "writing", taskId: writingTask.id, at: new Date().toISOString(), correct: null,
      assisted: helped, wordCount, text: writing, contentChecklist: [...covered],
    } };
    if (await save(pendingWriting.current.record)) setSavedWritingSignature(signature);
  }
  function markHelp() {
    if (savingRef.current) return;
    pendingSingle.current = null;
    if (active === "writing") setNotice("");
    setAssisted(true);
  }
  const latestWriting = latestWritingRecord(records, writingTask.id);
  const writingGoals = writingProgress(records, writingTasks);
  function restoreWritingDraft() {
    try {
      if(savingRef.current || writing.trim()) return;
      if(localOwner()!==owner.current) { setNotice("学习账号已变化，请刷新后重新进入训练。"); return; }
      const current=readSkillRecordsStrict(localStorage.getItem(storageKey)),draft=latestWritingRecord(current,writingTask.id);
      if(!draft) { setNotice("当前没有这题可恢复的已保存草稿。"); return; }
      if(localOwner()!==owner.current) return;
      setRecords(current);restoredWritingAssisted.current=draft.assisted;setAssisted(previous=>previous||draft.assisted);setWriting(draft.text!);setCovered([false,false,false]);setDraftRestored(true);
    } catch { setRecordsError(true);setNotice("草稿记录暂时无法核对，当前输入未修改。"); }
  }
  if (sentenceMode) return <section className="skills-section"><SentenceExpressionTraining onClose={() => setSentenceMode(false)} /></section>;
  return (
    <section className="skills-section">
      {recordsError && <aside role="alert" className="notice"><p>训练记录暂时无法读取，原始数据已保留，进度暂不显示。请先导出文件核对。</p><button onClick={exportRawRecords}>导出原始训练记录</button><p>此文件用于核对，不能直接作为学习备份导入。</p></aside>}
      {saving && <p role="status">正在保存本次训练…</p>}
      {!active ? (
        <>
          <div className="home-intro">
            <p className="eyebrow">把学过的英语，用起来</p>
            <h1>听得懂，也能表达。</h1>
            <p>从短任务开始，练习获取信息和组织表达。</p>
          </div>
          <div className="cards">
            {(Object.keys(names) as SkillKind[]).map((kind) => (
              <article key={kind} id={`skill-${kind}`} tabIndex={-1}>
                <p className="eyebrow">
                  {
                    {
                      listening: "听力 · 约 2 分钟",
                      reading: "阅读 · 约 3 分钟",
                      "short-answer": "阅读简答 · 约 5 分钟",
                      writing: "写作 · 约 5 分钟",
                      "oral-response": "口头回应 · 约 2 分钟",
                      cloze: "词汇运用 · 约 4 分钟",
                      "word-form": "词形运用 · 每题约 1 分钟",
                    }[kind]
                  }
                </p>
                <h3>{names[kind]}</h3>
                <p>
                  {
                    {
                      listening: "先听短句，再练通知中的时间、地点和物品。",
                      reading: "读图表和短文，练习定位、主旨、指代与推断。",
                      "short-answer": "读一篇短文，用英语回答三个问题。",
                      writing: "围绕生活场景，写清楚自己的想法。",
                      "oral-response": "先回应一个情境，再回顾自己说清了哪些要点。",
                      cloze: "结合整篇意思，选择词语或根据首字母填空。",
                      "word-form": "把名词、代词和动词等放进句子，用对形式。",
                    }[kind]
                  }
                </p>
                <p className="scope-note">
                  {!recordsReady ? "正在读取训练进度…" : recordsError ? "训练进度暂不可读取" : kind === "oral-response" ? <span aria-label="口头回应自报目标">自报练过 {oralProgress.attempted} / {oralProgress.total} 个情境 · 不含自动评分</span> : kind === "short-answer" ? <span aria-label="简答训练目标">已答 {shortAnswerTotals.attempted} / {shortAnswerTotals.total} 问 · 未看帮助且事实吻合 {shortAnswerTotals.matched} 问 · 待核对 {shortAnswerTotals.pending} 问</span> : kind === "writing" ? <span aria-label="写作训练目标">已留稿 {writingGoals.filter(goal => goal.attempted).length} / {writingGoals.length} 题 · 最近达到练习词数 {writingGoals.filter(goal => goal.lengthReached).length} 题</span> : kind === "reading" ? <span aria-label="阅读训练目标">已练 {readingTotals.attempted} / {readingTasks.length} 题 · 最近未看帮助答对 {readingTotals.independent} 题 · 到期巩固 {readingDue} 题</span> : kind === "word-form" ? <span aria-label="词形练习目标">已练 {currentWordFormProgress.attempted} / {currentWordFormProgress.total} 题 · 最近未看帮助答对 {currentWordFormProgress.unassistedCorrect} 题</span> : kind === "cloze" ? <span aria-label="语篇词汇目标">已练 {currentClozeProgress.attempted} / {currentClozeProgress.total} 空 · 最近未看帮助答对 {currentClozeProgress.unassistedCorrect} 空</span> : kind === "listening" ? <span aria-label="听记练习目标">已练 {currentListeningProgress.attempted} / {currentListeningProgress.total} 项 · 最近未看帮助答对 {currentListeningProgress.unassistedCorrect} 项</span> : <>已保存 {records.filter(record => record.kind === kind).length} {kind === "short-answer" ? "个回答" : "次训练"}</>}
                </p>
                {kind === "cloze" && clozeDue > 0 && <p className="scope-note" aria-label="语篇词汇到期巩固">到期巩固 {clozeDue} 空，按整篇复习。</p>}
                {kind === 'listening' && <p className="scope-note" aria-label="听记到期巩固">到期巩固 {listeningDue} 项，通知按整段复习。</p>}
                <button disabled={saving || !recordsReady || recordsError} onClick={() => begin(kind)}>开始训练</button>
              </article>
            ))}
          </div>
          <SentenceExpressionEntry onStart={() => setSentenceMode(true)} />
          <details hidden={!recordsReady || recordsError} className="reading-goals" aria-label="词形分类进度">
            <summary>看看哪类词形还需要练</summary>
            <p>每题只看最近一次结果；答错或借助帮助完成的题目，留待独立巩固。</p>
            <ul>{wordFormCategoryProgress(records).map(item => <li key={item.id}><strong>{item.label}</strong><span>未练 {item.unattempted} · 待巩固 {item.toPractise} · 最近未看帮助答对 {item.unassistedCorrect} / {item.total}</span></li>)}</ul>
            <p aria-label="换句子检验目标">换句子检验：已练 {currentWordFormContext.attempted} / {currentWordFormContext.total} 题 · 最近未看帮助答对 {currentWordFormContext.unassistedCorrect} 题</p>
            <small>这里只记录当前{wordFormTasks.length}题，不代表已掌握所有新语境。</small>
          </details>
          <section hidden={!recordsReady || recordsError} className="reading-goals" aria-label="阅读练习目标">
            <h2>阅读的小目标</h2>
            <p>每题取最近一次结果，重复练习不叠加数量。</p>
            <ul>{readingGoals.map(item => <li key={item.skill}><strong>{item.label}</strong><span>已练 {item.attempted} / {item.total} · 未看帮助答对 {item.unassistedCorrect}</span></li>)}</ul>
            <small>本题库记录用于发现薄弱点，之后还需要用新文章检验。</small>
          </section>
          <details hidden={!recordsReady || recordsError} className="reading-goals" aria-label="简答任务进度">
            <summary>看看简答的小目标</summary>
            <ul>{shortAnswerGoals.map(goal => <li key={goal.id}><strong>{goal.title}</strong><span>未答 {goal.unattempted} · 待核对 {goal.needsReview} · 借助帮助且事实吻合 {goal.assistedMatched} · 未看帮助且事实吻合 {goal.unassistedMatched} / {goal.total}</span>{goal.pendingQuestions.map(question => <p key={question.id} style={{ overflowWrap: "anywhere" }}>待核对的问题：<span lang="en">{question.question}</span><br />我的回答：<span lang="en">{question.answer}</span></p>)}</li>)}</ul>
            <small>每问只取最近记录。事实吻合不代表语法质量或中考得分。</small>
          </details>
          <details hidden={!recordsReady || recordsError} className="reading-goals" aria-label="写作任务进度">
            <summary>看看写作的小目标</summary>
            <ul>{writingGoals.map(goal => <li key={goal.id}><strong>{goal.title}</strong><span>{goal.attempted ? `最近 ${goal.words} 词 · 自评要点 ${goal.checked} / 3 · ${goal.assisted ? "借助帮助" : "未记录额外帮助"}` : "还未留下这题的草稿"}</span></li>)}</ul>
            <small>每题只看最近一版；词数与内容自评不代表语法或表达质量。</small>
          </details>
          <details hidden={!recordsReady || recordsError} className="reading-goals" aria-label="口头回应自评进度">
            <summary>看看下一次开口可以练什么</summary>
            <ul>{oralResponseGoals(records).map(goal => <li key={goal.id}><strong>{goal.title}</strong><span>{goal.attempted ? `最近自评要点 ${goal.checked} / 3 · ${goal.assisted ? "借助句子帮助" : "未记录额外帮助"}` : "还未保存这个情境的自评"}</span>{goal.attempted && <p>{goal.remaining.length ? `下一次可以试着：${goal.remaining.join("；")}` : "三个要点均已自评勾选，下次试着换一种说法。"}</p>}</li>)}</ul>
            <small>每个情境只看最近一次自报；勾选完整也不代表发音、流利度或口试达标。</small>
          </details>
          <section hidden={!recordsReady || recordsError} className="history">
            <h2>最近的能力训练</h2>
            {records.length ? (
              records
                .slice(-6)
                .reverse()
                .map((record) => (
                  <p key={record.id}>
                    {names[record.kind]} ·{" "}
                    {record.kind === "oral-response" ? "口头练习自评（非自动评分）" : record.kind === "short-answer" ? record.answerCheck === "matched" ? "参考事实吻合" : "已提交，待核对" : record.correct === null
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
      ) : (
        <section className="workspace" key={taskRun}>
          <button
            className="text-button"
            onClick={() => {
              generation.current++;
              lockAbort.current?.abort();
              pendingSingle.current = null; pendingWriting.current = null;
              stopAudio();
              setActive(null);
              if (entryRequest) onDailyClose?.();
            }}
          >
            {entryRequest ? "返回今日学习" : "回到能力训练"}
          </button>
          <p className="eyebrow">
            {
              {
                listening: "听记练习",
                reading: "阅读理解",
                "short-answer": "提取事实并简短回答",
                writing: "简短表达",
                "oral-response": "开口回应，再留下自评",
                cloze: "把词汇放回语篇理解",
                "word-form": "把单词放进句子，用对形式",
              }[active]
            }
          </p>
          <h1>{names[active]}</h1>
          {active === "oral-response" && <OralResponseTraining taskId={taskId} saving={saving} onSave={save} onNext={() => begin("oral-response")} />}
          {active === "word-form" && <WordFormTraining reason={wordFormReason} taskId={taskId} saving={saving} retryAssisted={assisted} onSave={save} onResult={setResult} onNext={repeat => begin("word-form", repeat)} />}
          {active === "cloze" && <p className="scope-note" aria-label="语篇词汇安排">{clozeReason}</p>}
          {active === "cloze" && <ClozeTraining saving={saving} textId={clozeTasks[taskIndex % clozeTasks.length].textId} retryAssisted={assisted} onSave={saveMany} onResult={setResult} onNext={repeat => begin("cloze", repeat)} />}
          {active === "short-answer" && <ShortAnswerTraining saving={saving} records={records} onSave={save} />}
          {active === "listening" && (
            <>
              <p className="scope-note" aria-label="听记安排">{listeningReason}</p>
              {!listeningTask.noticeId && <p>听句子，补全表示动作的关键词。</p>}
              <button disabled={saving || busy || result !== null} onClick={play}>
                {busy ? "正在播放…" : listeningTask.noticeId ? "播放通知" : "播放句子"}
              </button>
              <p className="scope-note">已请求播放 {plays} 次 · {heard ? "本轮已完整播放" : result !== null ? "本轮借助提示完成" : "听完后提交；需要时可查看文字稿"}</p>
              {listeningTask.noticeId ? <NoticeListening saving={saving} noticeId={listeningTask.noticeId} requested={plays > 0} completedPlayback={heard} retryAssisted={assisted} onSave={saveMany} onResult={correct => { stopAudio(); setResult(correct); }} onNext={repeat => begin("listening", repeat)} /> : <>
              <form
                onSubmit={(event) => {
                  event.preventDefault();
                  if (plays === 0 || (!heard && !assisted)) return;
                  submit(
                    matchesEnglishAnswer(answer, listeningTask.answers),
                  );
                }}
              >
                <label htmlFor="listening-answer" lang="en">
                  {listeningTask.template}
                </label>
                <input
                  className="skill-input"
                  id="listening-answer"
                  autoComplete="off"
                  value={answer}
                  disabled={saving || result !== null}
                  onChange={(event) => { pendingSingle.current = null; setAnswer(event.target.value); }}
                />
                <button
                  className="guided-primary"
                  disabled={saving || !answer.trim() || result !== null || plays === 0 || (!heard && !assisted)}
                >
                  检查听记
                </button>
              </form>
              <details
                onToggle={(event) => {
                  if (event.currentTarget.open) markHelp();
                }}
                hidden={saving}
                className="learning-help"
              >
                <summary>需要帮助，查看文字稿</summary>
                <p lang="en">{listeningTask.sentence}</p>
                <p>{listeningTask.translation}</p>
              </details>
              {result !== null && (
                <div className="feedback">
                  <h3>
                    {result ? "关键词记对了" : "再听一遍，关注表示动作的词"}
                  </h3>
                  <p>{listeningTask.explanation}</p>
                  <button onClick={() => begin("listening", result === false)}>
                    再练一次
                  </button>
                </div>
              )}
              </>}
            </>
          )}
          {active === "reading" && (
            <>
              <p className="scope-note" aria-label="阅读安排">{readingReason}</p>
              <ReadingMaterial task={readingTask} disabled={saving} submitted={result !== null} onHelp={markHelp} />
              <fieldset disabled={saving || result !== null}>
                <legend>{readingTask.question}</legend>
                {readingTask.choices.map((option, i) => (
                  <label key={option}>
                    <input
                      type="radio"
                      name="reading-place"
                      checked={choice === i}
                      onChange={() => { pendingSingle.current = null; setChoice(i); }}
                    />
                    {option}
                  </label>
                ))}
              </fieldset>
              <button
                disabled={saving || choice === null || result !== null}
                onClick={() => submit(choice === readingTask.answer)}
              >
                检查阅读
              </button>
              {result !== null && (
                <div className="feedback">
                  <h3>
                    {result
                      ? readingTask.success
                      : readingTask.textId ? "回到原文，再核对一下依据" : "回到安排表，再核对一下信息"}
                  </h3>
                  <p>{readingTask.explanation}</p>
                  {readingTask.textId && <div className="reading-evidence" aria-label="原文依据">{readingTask.evidence?.map(index => {
                    const sentence = readingTexts.find(text => text.id === readingTask.textId)!.sentences[index];
                    return <p key={index}><strong>第 {index + 1} 句：</strong><span lang="en">{sentence.en}</span></p>;
                  })}</div>}
                  <button onClick={() => begin("reading", result === false)}>
                    {readingTask.textId ? result ? "继续下一题" : "再练这一题" : "再练一次"}
                  </button>
                </div>
              )}
            </>
          )}
          {active === "writing" && (
            <>
              <h2>{writingTask.title}</h2>
              <p>{writingTask.prompt}</p>
              {latestWriting && !draftRestored && !writing.trim() && (
                <button
                  className="text-button"
                  onClick={restoreWritingDraft}
                >
                  接着最近一次草稿写
                </button>
              )}
              <details
                hidden={saving}
                className="learning-help"
                onToggle={(event) => {
                  if (event.currentTarget.open) markHelp();
                }}
              >
                <summary>需要帮助，看看句子支架</summary>
                <p>先选合适的句子，再把省略号换成你自己的内容。</p>
                <WritingStarter lines={writingTask.supportLines} disabled={saving} onAdd={sentence => { markHelp(); setNotice(""); setWriting(previous => previous.trim() ? `${previous.trimEnd()}\n${sentence}` : sentence); }} />

              </details>
              {draftRestored && <p className="scope-note">恢复旧稿后，请重新核对内容要点；原有辅助标记会保留。</p>}
              <p className="scope-note">先写一两句也可以保存，再慢慢补充。</p>
              <label htmlFor="writing-draft">我的英文消息</label>
              <textarea
                disabled={saving}
                id="writing-draft"
                rows={7}
                value={writing}
                onChange={(event) => { setNotice(""); setWriting(event.target.value); }}
                placeholder="Hi Alex, ..."
              />
              <p className="scope-note">{wordCount} 词 · 练习目标 30～50 词</p>
              <fieldset disabled={saving}>
                <legend>写完后，自己检查内容</legend>
                {writingTask.checklist.map((text, i) => (
                  <label key={text}>
                    <input
                      type="checkbox"
                      checked={covered[i]}
                      onChange={(event) => {
                        setNotice("");
                        setCovered(
                          covered.map((value, index) =>
                            index === i ? event.target.checked : value,
                          ),
                        );
                      }}
                    />
                    {text}
                  </label>
                ))}
              </fieldset>
              <button
                disabled={saving || !writing.trim() || savedWritingSignature === writingSignature}
                onClick={saveWriting}
              >
                保存这一版
              </button>

              {savedWritingSignature === writingSignature && (
                <div className="feedback">
                  <h3>这一版留下来了</h3>
                  <p>
                    {wordCount >= 30 && wordCount <= 50
                      ? "词数达到本次练习范围。"
                      : "可以继续调整到 30～50 词。"}{" "}
                    你自评完成了 {covered.filter(Boolean).length} / 3
                    个内容要点。
                  </p>
                  <small>这些检查尚未评价语法准确性和表达质量。</small>
                  <WritingSavedReview text={writing} checklist={covered} prompts={writingTask.checklist} onRevise={() => { const input=document.getElementById("writing-draft");input?.focus();input?.scrollIntoView({block:"center"}); }} />
                </div>
              )}
              <WritingVersionHistory key={writingTask.id} records={records} taskId={writingTask.id} expectedOwner={owner.current} />
            </>
          )}
        </section>
      )}
      {notice && (
        <p className="notice" role="status">
          {notice}
        </p>
      )}
    </section>
  );
}
