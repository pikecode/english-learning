"use client";
import { commitGrammar } from "../modules/storage/grammar-store";
import { localOwner } from "../modules/storage/identity";
import { newLearningId } from "../modules/learning/id";
import {
  writeLearningItem,
  removeLearningItem,
} from "../modules/storage/learning-store";
import { useCallback, useEffect, useRef, useState } from "react";
import LearningSync from "../components/learning-sync";
import LearningEntrance from "../components/learning-entrance";
import QuestionUnderstanding from "../components/question-understanding";
import KnowledgeMap from "../components/knowledge-map";
import {
  diagnosticLessons,
  recommendedGrammarTask,
  lessonQuestions,
} from "../modules/learning/curriculum";
import LearningOverview from "../components/learning-overview";
import LearningGoals from "../components/learning-goals";
import GrowthProgress from "../components/growth-progress";
import { appendReviewConfidence, type ReviewConfidence } from "../modules/learning/grammar-confidence";
import GrammarHistory from "../components/grammar-history";
import DailyPlan from "../components/daily-plan";
import SkillsTraining from "../components/skills-training";
import SentenceExpressionTraining from "../components/sentence-expression-training";
import LearningBackup from "../components/learning-backup";
import WordBankLearning, { type WordBankStart } from "../components/word-bank-learning";
import WordBankProgress from "../components/word-bank-progress";
import PassageLearning from "../components/passage-learning";
import { lessons, type Lesson } from "../modules/learning/content";
import { createQuestionVersion, questionVersionId, withQuestionVersions, type QuestionDraft, type QuestionResponse, type QuestionVersion } from "../modules/learning/question-evidence";
import { QuestionPageClock, timelineForegroundTime } from "../modules/learning/question-page-clock";
import {
  emptyState,
  readStateStrict,
  recordAttempt,
  StaleAttemptError,
  type State,
  type Attempt,
} from "../modules/learning/progress";
const storageKey = "english-learning-v1";
import {
  readGrammarCursorStrict,
  prepareGrammarCursorWrite,
  type GrammarCursor,
  type GrammarSession,
} from "../modules/learning/grammar-session";
const cursorKey = "english-grammar-session-v1";
export default function Home() {
  const [view, setView] = useState<"learn" | "progress" | "skills">("learn");
  const [dailySentence, setDailySentence] = useState(false);
  const [explore, setExplore] = useState(false);
  const [serverBackupReady, setServerBackupReady] = useState(false);
  const [accountId, setAccountId] = useState<string | null>(null);
  const [dataVersion, setDataVersion] = useState(0);
  const applySynced = useCallback(() => {
    try { setState(readStateStrict(localStorage.getItem(storageKey))); setDataError(false); }
    catch { setDataError(true); }
    owner.current = localOwner();
    refreshCursor();
    setDataVersion(value => value + 1);
  }, []);
  const [inTraining, setInTraining] = useState(false);
  const [inWordBank, setInWordBank] = useState(false);
  const wordBankStart = useRef<WordBankStart | null>(null);
  const [inCourse, setInCourse] = useState(false);
  const [state, setState] = useState<State>(emptyState);
  const [dataError, setDataError] = useState(false);
  const [saving, setSaving] = useState(false);
  const savingRef = useRef(false), alive = useRef(true), generation = useRef(0);
  const owner = useRef("guest");
  const lockAbort = useRef<AbortController | null>(null);
  const pendingAttempt = useRef<{ signature: string; attempt: Attempt } | null>(null);
  const [ready, setReady] = useState(false);
  const [notice, setNotice] = useState("");
  const [cursorSaveVersion, setCursorSaveVersion] = useState(0);
  const [cursorIssue, setCursorIssue] = useState<string | null>(null);
  const cursorRaw = useRef<string | null>(null);
  const cursorAbort = useRef<AbortController | null>(null);
  const [grammarCursor, setGrammarCursor] = useState<GrammarCursor | null>(
    null,
  );
  const [session, setSession] = useState<GrammarSession | null>(null);
  const [index, setIndex] = useState(0);
  const [choice, setChoice] = useState<number | null>(null);
  const [submitted, setSubmitted] = useState(false);
  const [hint, setHint] = useState(false);
  const [usedHint, setUsedHint] = useState(false);
  const [score, setScore] = useState(0);
  const [finished, setFinished] = useState(false);
  const [answerDrafts, setAnswerDrafts] = useState<QuestionDraft[]>([]);
  const [currentHelp, setCurrentHelp] = useState<boolean | null>(false);
  const foregroundFallback = useRef<QuestionPageClock | null>(null);
  const lifecycleHidden = useRef(false);
  const questionClock = useRef<{ key: string; clock: QuestionPageClock; canResume: boolean } | null>(null);
  const clockPolicy = useRef({ known: true, running: true });
  const pendingQuestionTime = useRef<{ signature: string; elapsed: number | null } | null>(null);
  const [now, setNow] = useState(0);
  function foregroundAt() {
    const at = performance.now();
    try {
      const timeline = timelineForegroundTime(performance.getEntriesByType("visibility-state"), at);
      if (timeline !== null) return timeline;
    } catch { /* Event accumulation also supports browsers without the entry type. */ }
    return foregroundFallback.current?.read(at) ?? NaN;
  }
  useEffect(() => {
    foregroundFallback.current = new QuestionPageClock(true, performance.now(), !document.hidden);
    lifecycleHidden.current = false;
    const visibility = () => {
      const visible = !lifecycleHidden.current && !document.hidden;
      if (visible) foregroundFallback.current?.resume(performance.now()); else foregroundFallback.current?.pause(performance.now());
      const current = questionClock.current;
      if (visible && current?.canResume) current.clock.resume(foregroundAt()); else current?.clock.pause(foregroundAt());
    };
    const hidden = () => { lifecycleHidden.current = true; visibility(); };
    const shown = () => { lifecycleHidden.current = false; visibility(); };
    document.addEventListener("visibilitychange", visibility);
    window.addEventListener("pagehide", hidden); window.addEventListener("pageshow", shown);
    return () => {
      questionClock.current?.clock.pause(foregroundAt());
      document.removeEventListener("visibilitychange", visibility);
      window.removeEventListener("pagehide", hidden); window.removeEventListener("pageshow", shown);
    };
  }, []);
  useEffect(() => {
    if (!session) { questionClock.current = null; return; }
    const current = { key: `${session.id}:${index}`, clock: new QuestionPageClock(clockPolicy.current.known, foregroundAt(), clockPolicy.current.running && !document.hidden && !lifecycleHidden.current), canResume: clockPolicy.current.running };
    questionClock.current = current;
    return () => { current.clock.pause(foregroundAt()); current.canResume = false; };
  }, [session?.id, index]);
  useEffect(() => {
    alive.current = true;
    try {
      owner.current = localOwner();
      setState(readStateStrict(localStorage.getItem(storageKey)));

    } catch {
      setDataError(true);
      setNotice("专项记录暂时无法读取，请先导出备份核对。");
    }
    refreshCursor();
    setNow(Date.now());
    setReady(true);
    return () => { alive.current = false; lockAbort.current?.abort(); cursorAbort.current?.abort(); };
  }, []);
  function refreshCursor() {
    try {
      const raw = localStorage.getItem(cursorKey);
      const latest = readGrammarCursorStrict(raw);
      cursorRaw.current = raw; setGrammarCursor(latest); setCursorIssue(null);
      return { cursor: latest };
    } catch {
      setCursorIssue("专项断点暂时无法读取，原有数据未覆盖。请先导出备份核对。");
      return null;
    }
  }
  useEffect(() => {
    if (!session || !ready) return;
    const cursor: GrammarCursor = { version: 1, session, index, choice, submitted, hinted: hint, usedHint, score, finished, answers: answerDrafts, currentHelp };
    const controller = new AbortController(); cursorAbort.current = controller;
    const run = generation.current, expectedOwner = owner.current;
    const timeout = setTimeout(() => controller.abort(), 5000);
    const active = () => alive.current && !controller.signal.aborted && run === generation.current && localOwner() === expectedOwner;
    const write = () => {
      if (!active()) {
        if (alive.current && !controller.signal.aborted && run === generation.current && localOwner() !== expectedOwner) throw new Error("专项断点所属账号已变化，请刷新后继续。");
        return;
      }
      const currentRaw = localStorage.getItem(cursorKey);
      const raw = prepareGrammarCursorWrite(currentRaw, cursorRaw.current, cursor);
      if (raw !== currentRaw) writeLearningItem(cursorKey, raw);
      cursorRaw.current = raw;
      setGrammarCursor(cursor); setCursorIssue(null);
    };
    void (async () => {
      try {
        if (navigator.locks) await navigator.locks.request(`english-grammar-cursor:${expectedOwner}`, { signal: controller.signal }, write);
        else write();
      } catch (error) {
        if (alive.current && run === generation.current && !controller.signal.aborted) setCursorIssue(error instanceof Error && /^专项断点/.test(error.message) ? error.message : "专项断点保存失败，本页仍可继续。");
        else if (alive.current && run === generation.current && controller.signal.aborted && cursorAbort.current === controller) setCursorIssue("专项断点等待超时，尚未保存；本页仍可继续。");
      } finally { clearTimeout(timeout); }
    })();
    return () => { controller.abort(); if (cursorAbort.current === controller) cursorAbort.current = null; clearTimeout(timeout); };
  }, [session, index, choice, submitted, hint, usedHint, score, finished, answerDrafts, currentHelp, ready, cursorSaveVersion]);
  useEffect(() => {
    if (session) return;
    const refresh = () => { try { setState(readStateStrict(localStorage.getItem(storageKey))); setDataError(false); } catch { setDataError(true); } refreshCursor(); };
    refresh();
    window.addEventListener("storage", refresh);
    window.addEventListener("english-learning-change", refresh);
    return () => { window.removeEventListener("storage", refresh); window.removeEventListener("english-learning-change", refresh); };
  }, [session]);
  function cancelPending() { generation.current++; lockAbort.current?.abort(); cursorAbort.current?.abort(); pendingAttempt.current = null; pendingQuestionTime.current = null; if (questionClock.current) { questionClock.current.canResume = false; questionClock.current.clock.pause(foregroundAt()); } }
  function canEnter() {
    try {
      if (localOwner() !== owner.current) { setNotice("学习账号已变化，请刷新后继续专项练习。"); return false; }
      const latest = readStateStrict(localStorage.getItem(storageKey));
      if (!refreshCursor()) return false;
      setState(latest); setDataError(false); return latest;
    } catch { setDataError(true); return false; }
  }
  function resumeGrammar() {
    if (savingRef.current || !canEnter()) return;
    const latest = readGrammarCursorStrict(localStorage.getItem(cursorKey));
    if (!latest) return;
    cancelPending();
    clockPolicy.current = { known: false, running: !latest.submitted };
    setSession(latest.session);
    setIndex(latest.index);
    setChoice(latest.choice);
    setSubmitted(latest.submitted);
    setHint(latest.hinted);
    setUsedHint(latest.usedHint);
    setScore(latest.score);
    setFinished(latest.finished);
    setAnswerDrafts(latest.answers ?? []);
    setCurrentHelp(latest.currentHelp === undefined ? latest.hinted ? true : latest.usedHint ? null : false : latest.currentHelp);
    window.scrollTo({ top: 0 });
  }
  function closeGrammar() {
    cancelPending();
    if (finished && session) {
      const sessionId = session.id, expectedOwner = owner.current, run = generation.current, expectedRaw = cursorRaw.current;
      const remove = () => {
        if (!alive.current || run !== generation.current || localOwner() !== expectedOwner) return;
        const raw = localStorage.getItem(cursorKey), latest = readGrammarCursorStrict(raw);
        if (latest?.session.id === sessionId && raw === expectedRaw) {
          removeLearningItem(cursorKey); cursorRaw.current = null; setGrammarCursor(null);
        }
      };
      void (async () => {
        try { if (navigator.locks) await navigator.locks.request(`english-grammar-cursor:${expectedOwner}`, { signal: AbortSignal.timeout(5000) }, remove); else remove(); }
        catch { if (alive.current) setCursorIssue("已保存的学习结果不受影响，专项断点尚未清理。"); }
      })();
    }
    setSession(null);
  }
  async function writeGrammar(change: (latest: State) => State): Promise<boolean> {
    const run = generation.current, expectedOwner = owner.current;
    const controller = new AbortController(); lockAbort.current = controller;
    const timeout = setTimeout(() => controller.abort(), 5000);
    setSaving(true); setNotice("");
    const active = () => alive.current && generation.current === run && localOwner() === expectedOwner;
    try {
      const write = () => commitGrammar(expectedOwner, change, active, controller.signal);
      const next = navigator.locks ? await navigator.locks.request(`english-grammar:${expectedOwner}`, { signal: controller.signal }, write) : await write();
      if (!active()) return false;
      setState(next); setDataError(false); setNow(Date.now()); return true;
    } catch (error) {
      if (alive.current && generation.current === run) {
        if (error instanceof Error && /专项.*(格式|冲突)/.test(error.message)) setDataError(true);
        setNotice(error instanceof StaleAttemptError ? error.message : "本次专项记录尚未保存，请重试；当前选择仍保留。");
      }
      return false;
    } finally {
      clearTimeout(timeout);
      if (lockAbort.current === controller) lockAbort.current = null;
      if (alive.current) setSaving(false);
    }
  }
  function save(attempt: Attempt, versions: QuestionVersion[] = []): Promise<boolean> {
    return writeGrammar(latest => recordAttempt(withQuestionVersions(latest, versions), attempt));
  }
  async function saveConfidence(event: ReviewConfidence): Promise<boolean> {
    if (savingRef.current) return false;
    savingRef.current = true;
    try { return await writeGrammar(latest => appendReviewConfidence(latest, event)); }
    finally { savingRef.current = false; }
  }
  function start(lesson: Lesson, mode: Attempt["mode"]) {
    if (savingRef.current) return;
    const latest = canEnter();
    if (!latest) return;
    cancelPending();
    clockPolicy.current = { known: true, running: true };
    setSession({
      id: newLearningId(),
      lesson,
      mode,
      sourceLessonIds:
        mode === "diagnostic"
          ? diagnosticLessons.map((item) => item.id)
          : lesson.practice.map(() => lesson.id),
      questions:
        mode === "diagnostic"
          ? diagnosticLessons.map((l) => l.review[0])
          : lessonQuestions(
              lesson,
              mode === "review" ? "review" : "practice",
              latest,
            ),
    });
    setIndex(0);
    setChoice(null);
    setSubmitted(false);
    setHint(false);
    setUsedHint(false);
    setScore(0);
    setFinished(false);
    setAnswerDrafts([]);
    setCurrentHelp(false);
  }
  async function answer(skipped = false) {
    if (!session || (choice === null && !skipped) || submitted || savingRef.current) return;
    savingRef.current = true;
    const run = generation.current;
    const timer = questionClock.current?.key === `${session.id}:${index}` ? questionClock.current : null;
    if (timer) timer.canResume = false;
    const sampledTime = timer?.clock.finish(foregroundAt()) ?? null;
    let accepted = false;
    try {
      if (localOwner() !== owner.current) { setNotice("学习账号已变化，请刷新后继续专项练习。"); return; }
      let latest: State;
      try { latest = readStateStrict(localStorage.getItem(storageKey)); }
      catch { setDataError(true); setNotice("专项记录暂时无法读取，请先导出备份核对。"); return; }
      const explicitHelp = currentHelp === true || hint || Boolean(document.querySelector(".workspace .question-understanding[open]"));
      const helped = explicitHelp || currentHelp === null;
      const correct = !skipped && choice === session.questions[index].answer;
      const nextScore = score + Number(correct);
      const timeSignature = JSON.stringify([session.id, index, skipped ? null : choice, helped]);
      if (pendingQuestionTime.current?.signature !== timeSignature) pendingQuestionTime.current = { signature: timeSignature, elapsed: sampledTime };
      const draft: QuestionDraft = [index, skipped ? null : choice, helped ? 1 : 0, pendingQuestionTime.current.elapsed];
      const nextDrafts = [...answerDrafts.filter(item => item[0] !== index), ...(currentHelp !== null || explicitHelp ? [draft] : [])].sort((a, b) => a[0] - b[0]);
      if (session.mode === "diagnostic" || index === session.questions.length - 1) {
        const selectedDrafts = session.mode === "diagnostic" ? nextDrafts.filter(item => item[0] === index) : nextDrafts;
        const versions = selectedDrafts.map(item => {
          const sourceId = session.sourceLessonIds[item[0]];
          return createQuestionVersion(sourceId, session.mode === "diagnostic" ? lessons.find(lesson => lesson.id === sourceId)?.title ?? sourceId : session.lesson.title, session.questions[item[0]]);
        });
        const responses: QuestionResponse[] = selectedDrafts.map((item, position) => [session.mode === "diagnostic" ? 0 : item[0], questionVersionId(versions[position]), item[1], item[2], item[3]]);
        const id = session.mode === "diagnostic" ? `${session.id}-${index}` : session.id;
        const facts = { id, lessonId: session.mode === "diagnostic" ? session.sourceLessonIds[index] : session.lesson.id, mode: session.mode, correct: session.mode === "diagnostic" ? Number(correct) : nextScore, total: session.mode === "diagnostic" ? 1 : session.questions.length, hinted: session.mode === "diagnostic" ? helped : usedHint || helped, ...(responses.length ? { responses } : {}) };
        const signature = JSON.stringify(facts);
        if (pendingAttempt.current?.signature !== signature) pendingAttempt.current = { signature, attempt: { ...facts, at: latest.attempts.find(item => item.id === id)?.at ?? new Date().toISOString() } };
        if (!await save(pendingAttempt.current.attempt, versions)) return;
      }
      if (!alive.current || generation.current !== run || localOwner() !== owner.current) return;
      if (skipped) setChoice(null);
      if (helped) setUsedHint(true);
      if (explicitHelp) setCurrentHelp(true);
      setAnswerDrafts(nextDrafts); setScore(nextScore); setSubmitted(true);
      accepted = true;
    } catch {
      if (alive.current && generation.current === run) setNotice("本次逐题记录尚未保存，请核对备份后重试；当前选择仍保留。");
    } finally {
      savingRef.current = false;
      if (!accepted && timer && alive.current && generation.current === run) {
        try { if (localOwner() === owner.current) { timer.canResume = true; if (!document.hidden && !lifecycleHidden.current) timer.clock.resume(foregroundAt()); } } catch { /* An unreadable identity must not resume measurement. */ }
      }
    }
  }
  function next() {
    if (!session || savingRef.current) return;
    pendingAttempt.current = null;
    pendingQuestionTime.current = null;
    if (index === session.questions.length - 1) {
      setFinished(true);
      return;
    }
    clockPolicy.current = { known: true, running: true };
    setIndex(index + 1);
    setChoice(null);
    setSubmitted(false);
    setHint(false);
    setCurrentHelp(false);
  }
  const recommended = recommendedGrammarTask(state, now).lesson;
  function startRecommendedGrammar() {
    const latest = canEnter();
    if (!latest) return;
    const task = recommendedGrammarTask(latest, Date.now());
    start(task.lesson, task.mode);
  }
  const question = session?.questions[index];
  const diagnostic = session?.mode === "diagnostic";
  const knownProgress = lessons
    .map((l) => state.progress[l.id])
    .filter(Boolean);
  const consolidated = knownProgress.filter((p) => p.level === 3).length;
  const dayKey = (date: Date) =>
    `${date.getFullYear()}-${date.getMonth()}-${date.getDate()}`;
  const activeDays = new Set(state.attempts.map((a) => dayKey(new Date(a.at))));
  const week = Array.from({ length: 7 }, (_, i) => {
    const date = new Date(now);
    date.setDate(date.getDate() - 6 + i);
    const attempts = state.attempts.filter(
      (a) => dayKey(new Date(a.at)) === dayKey(date),
    );
    return {
      label: `${date.getMonth() + 1}/${date.getDate()}`,
      count: attempts.reduce((sum, a) => sum + a.total, 0),
    };
  });
  const milestones = [
    {
      title: "迈出第一步",
      description: "完成一次诊断或练习",
      unlocked: state.attempts.length > 0,
    },
    {
      title: "学会一个小目标",
      description: "一次练习全部答对且未用提示",
      unlocked: state.attempts.some(
        (a) => a.mode === "practice" && a.correct === a.total && !a.hinted,
      ),
    },
    {
      title: "记忆经得住时间",
      description: "一个目标通过两轮到期复测",
      unlocked: consolidated > 0,
    },
    {
      title: "专项练习三天",
      description: "在三个不同日期留下学习记录",
      unlocked: activeDays.size >= 3,
    },
  ];
  return (
    <div className="shell">
      <LearningEntrance footer={<footer>原创样例课程，待教学审核 · 本机保存，关联账号后自动同步 · 当前提供 {lessons.length} 个专项微课</footer>} accountVisible={view === "progress" && !inWordBank && !inCourse && !inTraining && !session} busy={inWordBank || inCourse || inTraining || session !== null} onServerReady={setServerBackupReady} onIdentityChange={setAccountId} onOpenAccount={() => { setView("progress"); requestAnimationFrame(() => document.getElementById("learning-account")?.scrollIntoView({block:"start"})); }}>
      <LearningSync
        userId={accountId}
        busy={inWordBank || inCourse || inTraining || session !== null}
        onApplied={applySynced}
        onReview={() => {
          if (inWordBank || inCourse || inTraining || session) return;
          setView("progress");
          requestAnimationFrame(() => {
            const target = document.getElementById("learning-backup");
            if (target instanceof HTMLDetailsElement) { target.open = true; target.scrollIntoView({ block: "start" }); target.focus({ preventScroll: true }); }
          });
        }}
      />
      <header>
        <a className="brand" href="/">
          <span className="brand-mark" aria-hidden="true">
            知
          </span>
          知英语
        </a>
        <span className="header-note">上海中考英语</span>
        {view !== "progress" && <GrowthProgress key={`growth-chip-${dataVersion}`} chip />}
        {!inWordBank && !inCourse && !inTraining && !session && (
          <button
            className="header-account text-button"
            onClick={() => {
              setView("progress");
              requestAnimationFrame(() =>
                document
                  .getElementById("learning-account")
                  ?.scrollIntoView({ block: "start" }),
              );
            }}
          >
            学习账号
          </button>
        )}
      </header>
      <main>
        {cursorIssue && <div role="alert" className="feedback"><p>{cursorIssue}</p>{session && !/另一页|账号/.test(cursorIssue) && <button disabled={saving} onClick={() => { setCursorIssue(null); setCursorSaveVersion(value => value + 1); }}>重试保存断点</button>}</div>}
        {dataError && <p role="alert" className="feedback">专项记录暂时无法读取，原有数据未覆盖。请先导出备份核对，修复后再继续。</p>}
        {saving && <p role="status">正在保存专项记录…</p>}
        {notice && (
          <p role="status" className="notice">
            {notice}
          </p>
        )}
        {!session ? (
          <>
            {!inWordBank && !inCourse && !inTraining && (
              <nav className="main-tabs" aria-label="主导航">
                <button
                  aria-current={view === "learn" ? "page" : undefined}
                  onClick={() => {
                    setView("learn");
                    window.scrollTo({ top: 0 });
                  }}
                >
                  今日学习
                </button>
                <button
                  aria-current={view === "progress" ? "page" : undefined}
                  onClick={() => {
                    setView("progress");
                    window.scrollTo({ top: 0 });
                  }}
                >
                  我的进步
                </button>
                <button
                  aria-current={view === "skills" ? "page" : undefined}
                  onClick={() => {
                    setView("skills");
                    window.scrollTo({ top: 0 });
                  }}
                >
                  能力训练
                </button>
              </nav>
            )}
            {view === "learn" && !inWordBank && !inCourse && (
              <section className="home-intro home-intro-learn">
                <p className="eyebrow">一点点积累，一步步掌握</p>
                <h1>今天，学会几句英语。</h1>
                <p>听懂一句，读出一句，再试着自己说出来。</p>
              </section>
            )}
            <DailyPlan revision={dataVersion} active={view === "learn" && !inWordBank && !inCourse && !inTraining} onNavigate={(destination, taskId) => {
              if (destination === "sentences") { setDailySentence(true); setInTraining(true); setView("skills"); window.scrollTo({ top: 0 }); return; }
              if (destination === "grammar") { startRecommendedGrammar(); return; }
              if (destination === "words" || destination === "passages") setExplore(true);
              if (destination === "words") wordBankStart.current?.start();
              if (destination === "skills") setView("skills");
              requestAnimationFrame(() => {
                const target = document.getElementById(destination === "skills" ? `skill-${taskId === "application" ? "reading" : taskId === "oral" ? "oral-response" : taskId}` : destination === "words" ? "daily-words" : "daily-passages");
                target?.scrollIntoView({ block: "start" });
                target?.focus({ preventScroll: true });
              });
            }} />
            {view === "progress" && !inCourse && !inWordBank && <>
              <section className="home-intro"><p className="eyebrow">每一步，都有迹可循</p><h1>我的学习进步</h1><p>看看当前课程练到了哪里，下一步再前进一点。</p></section>
              <LearningGoals key={`goals-${dataVersion}`} active onContinue={() => { setView("learn"); window.scrollTo({ top: 0 }); }} />
              <GrowthProgress key={`growth-progress-${dataVersion}`} />
            </>}
            <details className="home-explore" hidden={view === "skills"} open={view === "progress" || inCourse || inWordBank || explore} onToggle={event => { if (view === "learn" && !inCourse && !inWordBank) setExplore(event.currentTarget.open); }}>
              <summary hidden={view !== "learn" || inCourse || inWordBank}><span>自己选内容</span><small>短文、词卡和复习</small></summary>
            <div id="daily-passages" tabIndex={-1} hidden={view === "skills" || inWordBank}>
              <PassageLearning
                key={dataVersion}
                view={view === "progress" ? "progress" : "learn"}
                onActiveChange={setInCourse}
              />
            </div>
            {view === "learn" && !inCourse && <div id="daily-words" tabIndex={-1}><WordBankLearning key={`words-${dataVersion}`} startRef={wordBankStart} onActiveChange={setInWordBank} /></div>}
            </details>
            {view === "skills" && dailySentence && <SentenceExpressionTraining key={`daily-sentence-${dataVersion}`} daily onClose={() => { setDailySentence(false); setInTraining(false); setView("learn"); window.scrollTo({ top: 0 }); }} />}
            {view === "skills" && !dailySentence && (
              <SkillsTraining
                key={dataVersion}
                onActiveChange={setInTraining}
              />
            )}
            <div
              className="progress-drawer"
              hidden={view !== "progress" || inCourse}
            >
              {!dataError && <LearningOverview
                key={dataVersion}
                active={view === "progress" && !inCourse}
              />}
              <WordBankProgress key={`word-progress-${dataVersion}`} active={view === "progress" && !inCourse && !inWordBank} />
              <h2 className="review-history-title">巩固与练习</h2>
              <div className="practice-entry">
                {grammarCursor && (
                  <button className="resume-grammar" disabled={dataError || saving} onClick={resumeGrammar}>
                    继续上次专项 ·{" "}
                    {grammarCursor.session.mode === "diagnostic"
                      ? "基础诊断"
                      : grammarCursor.session.lesson.title}
                  </button>
                )}
                <button
                  disabled={!ready || dataError || saving}
                  onClick={startRecommendedGrammar}
                >
                  词汇语法专项练习
                </button>
                <button
                  className="secondary"
                  disabled={!ready || dataError || saving}
                  onClick={() => start(lessons[0], "diagnostic")}
                >
                  基础诊断 · 6 题
                </button>
              </div>
              <section hidden={dataError} className="growth" aria-label="学习进度">
                <div className="section-title">
                  <div>
                    <h2>词汇语法专项进展</h2>
                    <p>每一步都有记录，复习让记忆更扎实。</p>
                  </div>
                </div>
                <div className="metrics">
                  <div>
                    <strong>
                      {knownProgress.length}
                      <small> / {lessons.length}</small>
                    </strong>
                    <span>已开始的知识点</span>
                  </div>
                  <div>
                    <strong>{consolidated}</strong>
                    <span>通过阶段复测</span>
                  </div>
                  <div>
                    <strong>{activeDays.size}</strong>
                    <span>累计学习天数</span>
                  </div>
                  <div>
                    <strong>
                      {state.attempts.reduce((sum, a) => sum + a.total, 0)}
                    </strong>
                    <span>累计作答题数</span>
                  </div>
                </div>
                <p className="scope-note">
                  当前进度覆盖 {lessons.length}{" "}
                  个样例知识点。阶段复测表示通过延迟检查，之后仍会安排复习。
                </p>
                <div className="growth-columns">
                  <div className="week">
                    <h3>近七天专项作答</h3>
                    <div className="week-days">
                      {week.map((d) => (
                        <div
                          key={d.label}
                          className={d.count ? "active-day" : ""}
                        >
                          <span>{d.label}</span>
                          <strong>{d.count}</strong>
                          <small>题</small>
                        </div>
                      ))}
                    </div>
                    <p>每次完成的作答都会积累下来。</p>
                  </div>
                  <div className="milestones">
                    <h3>我的阶段成就</h3>
                    {milestones.map((m) => (
                      <div
                        key={m.title}
                        className={
                          m.unlocked ? "milestone unlocked" : "milestone"
                        }
                      >
                        <span aria-label={m.unlocked ? "已达成" : "待达成"}>
                          {m.unlocked ? "✓" : "○"}
                        </span>
                        <div>
                          <strong>{m.title}</strong>
                          <small>{m.description}</small>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </section>
              {!dataError && <KnowledgeMap
                state={state}
                ready={ready}
                onStart={(lesson) => {
                  start(
                    lesson,
                    state.progress[lesson.id] ? "review" : "practice",
                  );
                  window.scrollTo({ top: 0 });
                }}
              />}
              <section hidden={dataError} className="history">
                <h2>最近的专项练习</h2>
                {state.attempts.length === 0 ? (
                  <p>完成一次诊断或练习后，这里会留下你的学习足迹。</p>
                ) : (
                  <ul>
                    {state.attempts
                      .slice(-5)
                      .reverse()
                      .map((a) => (
                        <GrammarHistory key={a.id} attempt={a} versions={state.questionVersions} confidence={state.reviewConfidence} onConfidence={saveConfidence} saving={saving} />
                      ))}
                  </ul>
                )}
              </section>
              <LearningBackup allowServer={serverBackupReady} />
            </div>
          </>
        ) : (
          <section className="workspace">
            <button className="text-button" onClick={closeGrammar}>
              返回学习地图
            </button>
            {finished ? (
              <div className="result">
                <p className="eyebrow">这一步完成了</p>
                <h1>
                  {score === session.questions.length
                    ? "这次练习全部答对"
                    : "找到需要巩固的地方了"}
                </h1>
                <p>
                  共 {session.questions.length} 题，答对 {score} 题。
                </p>
                <p>
                  {diagnostic
                    ? "这次诊断提供初步线索，应用会结合前置知识推荐需要巩固的小目标。"
                    : usedHint
                      ? "这次借助帮助完成，学习足迹已保存。再独立通过检查，就能提高巩固阶段。"
                      : "学习结果已记录，下一次复习时间可以在学习地图查看。"}
                </p>
                {!diagnostic && <GrowthProgress receipt />}
                {diagnostic && (
                  <button onClick={startRecommendedGrammar}>
                    开始补习 · {recommended.title}
                  </button>
                )}
                <button
                  className={diagnostic ? "secondary" : undefined}
                  onClick={closeGrammar}
                >
                  回到学习地图
                </button>
              </div>
            ) : (
              <>
                <p className="eyebrow">
                  {diagnostic ? "基础诊断" : session.lesson.category} ·{" "}
                  {index + 1} / {session.questions.length}
                </p>
                <progress
                  value={index + Number(submitted)}
                  max={session.questions.length}
                />
                <h1>
                  {diagnostic
                    ? lessons.find(
                        (item) => item.id === session.sourceLessonIds[index],
                      )?.title
                    : session.lesson.title}
                </h1>
                {session.mode === "practice" && (
                  <div className="lesson">
                    <h2>{session.lesson.goal}</h2>
                    <p>{session.lesson.explanation}</p>
                    <p className="example" lang="en">
                      {session.lesson.example}
                    </p>
                    {session.lesson.exampleTranslation && (
                      <p className="lesson-example-translation">
                        {session.lesson.exampleTranslation}
                      </p>
                    )}
                    <small>{session.lesson.warning}</small>
                  </div>
                )}
                {question?.translation &&
                  (session.mode === "practice" || hint || submitted) && (
                    <p className="question-translation">
                      {question.translation}
                    </p>
                  )}
                {question?.translation &&
                  session.mode !== "practice" &&
                  !hint &&
                  !submitted && (
                    <button
                      className="text-button"
                      disabled={saving}
                      onClick={() => {
                        setHint(true);
                        setUsedHint(true);
                        setCurrentHelp(true);
                      }}
                    >
                      这句看不懂，先认词
                    </button>
                  )}
                <fieldset disabled={submitted || saving}>
                  <legend lang="en">{question?.prompt}</legend>
                  {question &&
                    !saving && (session.mode === "practice" || hint || submitted) && (
                      <QuestionUnderstanding
                        key={question.prompt}
                        prompt={question.prompt}
                        wordMeanings={question.wordMeanings}
                        expanded={hint}
                        onExpand={() => {
                          if (!submitted && !savingRef.current) { setUsedHint(true); setCurrentHelp(true); }
                        }}
                      />
                    )}

                  {question?.choices.map((c, i) => (
                    <label key={c} className={choice === i ? "selected" : ""}>
                      <input
                        type="radio"
                        name="answer"
                        checked={choice === i}
                        onChange={() => setChoice(i)}
                      />
                      <span lang="en">{c}</span>
                    </label>
                  ))}
                </fieldset>
                {!submitted && !diagnostic && (
                  <button
                    className="text-button"
                    disabled={saving}
                    onClick={() => {
                      setHint(true);
                      setUsedHint(true);
                      setCurrentHelp(true);
                    }}
                  >
                    给我一点提示
                  </button>
                )}
                {hint && <p className="hint">{question?.hint}</p>}
                {diagnostic && !submitted && (
                  <button
                    className="text-button"
                    disabled={saving}
                    onClick={() => { void answer(true); }}
                  >
                    还没学过，先记录下来
                  </button>
                )}
                {submitted ? (
                  <div className="feedback" role="status">
                    <h3>
                      {choice === question?.answer ? "答对了" : "再看一下这里"}
                    </h3>
                    <p>{question?.explanation}</p>
                    <button onClick={next}>
                      {index === session.questions.length - 1
                        ? "查看学习结果"
                        : "继续下一题"}
                    </button>
                  </div>
                ) : (
                  <button disabled={saving || choice === null} onClick={() => answer()}>
                    确认答案
                  </button>
                )}
              </>
            )}
          </section>
        )}
      </main>
      </LearningEntrance>
    </div>
  );
}
