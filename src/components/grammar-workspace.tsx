"use client";
import { useEffect, useRef, useState } from "react";
import { commitGrammar } from "../modules/storage/grammar-store";
import { localOwner } from "../modules/storage/identity";
import { newLearningId } from "../modules/learning/id";
import {
  writeLearningItem,
  removeLearningItem,
} from "../modules/storage/learning-store";
import { runWithOwnerLock } from "../modules/client/locked-storage";
import {
  readInstantChoice,
  subscribeInstantChoice,
  writeInstantChoice,
} from "../modules/client/preferences";
import { playCorrectChime } from "../modules/client/sound-fx";
import QuestionUnderstanding from "./question-understanding";
import GrowthProgress from "./growth-progress";
import {
  diagnosticLessons,
  recommendedGrammarTask,
  lessonQuestions,
} from "../modules/learning/curriculum";
import { lessons, type Lesson } from "../modules/learning/content";
import {
  createQuestionVersion,
  questionVersionId,
  withQuestionVersions,
  type QuestionDraft,
  type QuestionResponse,
  type QuestionVersion,
} from "../modules/learning/question-evidence";
import {
  QuestionPageClock,
  timelineForegroundTime,
} from "../modules/learning/question-page-clock";
import {
  emptyState,
  readStateStrict,
  recordAttempt,
  StaleAttemptError,
  type State,
  type Attempt,
} from "../modules/learning/progress";
import {
  readGrammarCursorStrict,
  prepareGrammarCursorWrite,
  type GrammarCursor,
  type GrammarSession,
} from "../modules/learning/grammar-session";

const storageKey = "english-learning-v1";
const cursorKey = "english-grammar-session-v1";

export type GrammarLaunchInput =
  | { kind: "diagnostic"; daily: boolean }
  | { kind: "recommended"; daily: boolean }
  | { kind: "lesson"; lessonId: string; mode?: "practice" | "review"; daily: boolean }
  | { kind: "resume"; daily: boolean };

export type GrammarLaunch = GrammarLaunchInput & { id: number };

export default function GrammarWorkspace({
  launch,
  onClose,
  onFocusChange,
  onDataChanged,
}: {
  launch: GrammarLaunch;
  onClose: (daily: boolean) => void;
  onFocusChange?: (focused: boolean) => void;
  onDataChanged?: () => void;
}) {
  const [state, setState] = useState<State>(emptyState);
  const [dataError, setDataError] = useState(false);
  const [saving, setSaving] = useState(false);
  const savingRef = useRef(false);
  const alive = useRef(true);
  const generation = useRef(0);
  const owner = useRef("guest");
  const lockAbort = useRef<AbortController | null>(null);
  const pendingAttempt = useRef<{ signature: string; attempt: Attempt } | null>(null);
  const [ready, setReady] = useState(false);
  const [notice, setNotice] = useState("");
  const [cursorSaveVersion, setCursorSaveVersion] = useState(0);
  const [cursorIssue, setCursorIssue] = useState<string | null>(null);
  const cursorRaw = useRef<string | null>(null);
  const cursorAbort = useRef<AbortController | null>(null);
  const [session, setSession] = useState<GrammarSession | null>(null);
  const [index, setIndex] = useState(0);
  const [choice, setChoice] = useState<number | null>(null);
  const [submitted, setSubmitted] = useState(false);
  const [hint, setHint] = useState(false);
  const [usedHint, setUsedHint] = useState(false);
  const [score, setScore] = useState(0);
  const [combo, setCombo] = useState(0);
  const [finished, setFinished] = useState(false);
  const [answerDrafts, setAnswerDrafts] = useState<QuestionDraft[]>([]);
  const [currentHelp, setCurrentHelp] = useState<boolean | null>(false);
  const foregroundFallback = useRef<QuestionPageClock | null>(null);
  const lifecycleHidden = useRef(false);
  const questionClock = useRef<{
    key: string;
    clock: QuestionPageClock;
    canResume: boolean;
  } | null>(null);
  const clockPolicy = useRef({ known: true, running: true });
  const pendingQuestionTime = useRef<{
    signature: string;
    elapsed: number | null;
  } | null>(null);
  const [now, setNow] = useState(0);
  const [instantChoice, setInstantChoice] = useState(false);

  useEffect(() => {
    setInstantChoice(readInstantChoice());
    return subscribeInstantChoice(setInstantChoice);
  }, []);

  function foregroundAt() {
    const at = performance.now();
    try {
      const timeline = timelineForegroundTime(
        performance.getEntriesByType("visibility-state"),
        at,
      );
      if (timeline !== null) return timeline;
    } catch {
      /* Event accumulation also supports browsers without the entry type. */
    }
    return foregroundFallback.current?.read(at) ?? NaN;
  }

  useEffect(() => {
    onFocusChange?.(Boolean(session && !finished));
  }, [session, finished, onFocusChange]);

  useEffect(() => {
    foregroundFallback.current = new QuestionPageClock(
      true,
      performance.now(),
      !document.hidden,
    );
    lifecycleHidden.current = false;
    const visibility = () => {
      const visible = !lifecycleHidden.current && !document.hidden;
      if (visible) foregroundFallback.current?.resume(performance.now());
      else foregroundFallback.current?.pause(performance.now());
      const current = questionClock.current;
      if (visible && current?.canResume) current.clock.resume(foregroundAt());
      else current?.clock.pause(foregroundAt());
    };
    const hidden = () => {
      lifecycleHidden.current = true;
      visibility();
    };
    const shown = () => {
      lifecycleHidden.current = false;
      visibility();
    };
    document.addEventListener("visibilitychange", visibility);
    window.addEventListener("pagehide", hidden);
    window.addEventListener("pageshow", shown);
    return () => {
      questionClock.current?.clock.pause(foregroundAt());
      document.removeEventListener("visibilitychange", visibility);
      window.removeEventListener("pagehide", hidden);
      window.removeEventListener("pageshow", shown);
    };
  }, []);

  useEffect(() => {
    if (!session) {
      questionClock.current = null;
      return;
    }
    const current = {
      key: `${session.id}:${index}`,
      clock: new QuestionPageClock(
        clockPolicy.current.known,
        foregroundAt(),
        clockPolicy.current.running &&
          !document.hidden &&
          !lifecycleHidden.current,
      ),
      canResume: clockPolicy.current.running,
    };
    questionClock.current = current;
    return () => {
      current.clock.pause(foregroundAt());
      current.canResume = false;
    };
  }, [session?.id, index]);

  function cancelPending() {
    generation.current++;
    lockAbort.current?.abort();
    cursorAbort.current?.abort();
    pendingAttempt.current = null;
    pendingQuestionTime.current = null;
    if (questionClock.current) {
      questionClock.current.canResume = false;
      questionClock.current.clock.pause(foregroundAt());
    }
  }

  function refreshCursor() {
    try {
      const raw = localStorage.getItem(cursorKey);
      const latest = readGrammarCursorStrict(raw);
      cursorRaw.current = raw;
      setCursorIssue(null);
      return { cursor: latest };
    } catch {
      setCursorIssue(
        "专项断点暂时无法读取，原有数据未覆盖。请先导出备份核对。",
      );
      return null;
    }
  }

  function canEnter(): State | false {
    try {
      if (localOwner() !== owner.current) {
        setNotice("学习账号已变化，请刷新后继续专项练习。");
        return false;
      }
      const latest = readStateStrict(localStorage.getItem(storageKey));
      if (!refreshCursor()) return false;
      setState(latest);
      setDataError(false);
      return latest;
    } catch {
      setDataError(true);
      setNotice("专项记录暂时无法读取，请先导出备份核对。");
      return false;
    }
  }

  function beginSession(lesson: Lesson, mode: Attempt["mode"], latest: State) {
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
    setCombo(0);
    setFinished(false);
    setAnswerDrafts([]);
    setCurrentHelp(false);
    window.scrollTo({ top: 0 });
  }

  useEffect(() => {
    alive.current = true;
    try {
      owner.current = localOwner();
      const latest = readStateStrict(localStorage.getItem(storageKey));
      setState(latest);
      setDataError(false);
      const loadedCursor = refreshCursor();
      setNow(Date.now());
      if (loadedCursor) {
        if (launch.kind === "resume") {
          const cursor = loadedCursor.cursor;
          if (cursor) {
            cancelPending();
            clockPolicy.current = { known: false, running: !cursor.submitted };
            setSession(cursor.session);
            setIndex(cursor.index);
            setChoice(cursor.choice);
            setSubmitted(cursor.submitted);
            setHint(cursor.hinted);
            setUsedHint(cursor.usedHint);
            setScore(cursor.score);
            setFinished(cursor.finished);
            setAnswerDrafts(cursor.answers ?? []);
            setCurrentHelp(
              cursor.currentHelp === undefined
                ? cursor.hinted
                  ? true
                  : cursor.usedHint
                    ? null
                    : false
                : cursor.currentHelp,
            );
            window.scrollTo({ top: 0 });
          } else {
            setNotice("没有可继续的专项断点。");
          }
        } else if (launch.kind === "diagnostic") {
          beginSession(lessons[0], "diagnostic", latest);
        } else if (launch.kind === "recommended") {
          const task = recommendedGrammarTask(latest, Date.now());
          beginSession(task.lesson, task.mode, latest);
        } else {
          const chosen = lessons.find((item) => item.id === launch.lessonId);
          if (chosen) {
            const due = latest.progress[chosen.id]?.due;
            const mode =
              launch.mode ??
              (due && Date.parse(due) <= Date.now() ? "review" : "practice");
            beginSession(chosen, mode, latest);
          } else {
            const task = recommendedGrammarTask(latest, Date.now());
            beginSession(task.lesson, task.mode, latest);
          }
        }
      }
    } catch {
      setDataError(true);
      setNotice("专项记录暂时无法读取，请先导出备份核对。");
    }
    setReady(true);
    return () => {
      alive.current = false;
      lockAbort.current?.abort();
      cursorAbort.current?.abort();
      onFocusChange?.(false);
    };
  }, [launch.id]);

  useEffect(() => {
    if (!session || !ready) return;
    const cursor: GrammarCursor = {
      version: 1,
      session,
      index,
      choice,
      submitted,
      hinted: hint,
      usedHint,
      score,
      finished,
      answers: answerDrafts,
      currentHelp,
    };
    const controller = new AbortController();
    cursorAbort.current = controller;
    const run = generation.current;
    const expectedOwner = owner.current;
    const timeout = setTimeout(() => controller.abort(), 5000);
    const active = () =>
      alive.current &&
      !controller.signal.aborted &&
      run === generation.current &&
      localOwner() === expectedOwner;
    const write = () => {
      if (!active()) {
        if (
          alive.current &&
          !controller.signal.aborted &&
          run === generation.current &&
          localOwner() !== expectedOwner
        )
          throw new Error("专项断点所属账号已变化，请刷新后继续。");
        return;
      }
      const currentRaw = localStorage.getItem(cursorKey);
      const raw = prepareGrammarCursorWrite(currentRaw, cursorRaw.current, cursor);
      if (raw !== currentRaw) writeLearningItem(cursorKey, raw);
      cursorRaw.current = raw;
      setCursorIssue(null);
    };
    void (async () => {
      try {
        await runWithOwnerLock(
          `english-grammar-cursor:${expectedOwner}`,
          write,
          { controller },
        );
      } catch (error) {
        if (
          alive.current &&
          run === generation.current &&
          !controller.signal.aborted
        )
          setCursorIssue(
            error instanceof Error && /^专项断点/.test(error.message)
              ? error.message
              : "专项断点保存失败，本页仍可继续。",
          );
        else if (
          alive.current &&
          run === generation.current &&
          controller.signal.aborted &&
          cursorAbort.current === controller
        )
          setCursorIssue("专项断点等待超时，尚未保存；本页仍可继续。");
      } finally {
        clearTimeout(timeout);
      }
    })();
    return () => {
      controller.abort();
      if (cursorAbort.current === controller) cursorAbort.current = null;
      clearTimeout(timeout);
    };
  }, [
    session,
    index,
    choice,
    submitted,
    hint,
    usedHint,
    score,
    finished,
    answerDrafts,
    currentHelp,
    ready,
    cursorSaveVersion,
  ]);

  function closeGrammar() {
    cancelPending();
    if (finished && session) {
      const sessionId = session.id;
      const expectedOwner = owner.current;
      const run = generation.current;
      const expectedRaw = cursorRaw.current;
      const remove = () => {
        if (
          !alive.current ||
          run !== generation.current ||
          localOwner() !== expectedOwner
        )
          return;
        const raw = localStorage.getItem(cursorKey);
        const latest = readGrammarCursorStrict(raw);
        if (latest?.session.id === sessionId && raw === expectedRaw) {
          removeLearningItem(cursorKey);
          cursorRaw.current = null;
        }
      };
      void (async () => {
        try {
          await runWithOwnerLock(
            `english-grammar-cursor:${expectedOwner}`,
            remove,
          );
        } catch {
          if (alive.current)
            setCursorIssue("已保存的学习结果不受影响，专项断点尚未清理。");
        }
      })();
    }
    onFocusChange?.(false);
    onClose(launch.daily);
  }

  async function writeGrammar(
    change: (latest: State) => State,
  ): Promise<boolean> {
    const run = generation.current;
    const expectedOwner = owner.current;
    const controller = new AbortController();
    lockAbort.current = controller;
    const timeout = setTimeout(() => controller.abort(), 5000);
    setSaving(true);
    setNotice("");
    const active = () =>
      alive.current &&
      generation.current === run &&
      localOwner() === expectedOwner;
    try {
      const write = () =>
        commitGrammar(expectedOwner, change, active, controller.signal);
      const next = await runWithOwnerLock(
        `english-grammar:${expectedOwner}`,
        write,
        { controller },
      );
      if (!active()) return false;
      setState(next);
      setDataError(false);
      setNow(Date.now());
      onDataChanged?.();
      return true;
    } catch (error) {
      if (alive.current && generation.current === run) {
        if (error instanceof Error && /专项.*(格式|冲突)/.test(error.message))
          setDataError(true);
        setNotice(
          error instanceof StaleAttemptError
            ? error.message
            : "本次专项记录尚未保存，请重试；当前选择仍保留。",
        );
      }
      return false;
    } finally {
      clearTimeout(timeout);
      if (lockAbort.current === controller) lockAbort.current = null;
      if (alive.current) setSaving(false);
    }
  }

  function save(
    attempt: Attempt,
    versions: QuestionVersion[] = [],
  ): Promise<boolean> {
    return writeGrammar((latest) =>
      recordAttempt(withQuestionVersions(latest, versions), attempt),
    );
  }

  function startRecommendedGrammar() {
    if (savingRef.current) return;
    const latest = canEnter();
    if (!latest) return;
    const task = recommendedGrammarTask(latest, Date.now());
    beginSession(task.lesson, task.mode, latest);
  }

  async function answer(skipped = false, overrideChoice?: number) {
    const picked = overrideChoice !== undefined ? overrideChoice : choice;
    if (
      !session ||
      (picked === null && !skipped) ||
      submitted ||
      savingRef.current
    )
      return;
    savingRef.current = true;
    const run = generation.current;
    const timer =
      questionClock.current?.key === `${session.id}:${index}`
        ? questionClock.current
        : null;
    if (timer) timer.canResume = false;
    const sampledTime = timer?.clock.finish(foregroundAt()) ?? null;
    let accepted = false;
    try {
      if (localOwner() !== owner.current) {
        setNotice("学习账号已变化，请刷新后继续专项练习。");
        return;
      }
      let latest: State;
      try {
        latest = readStateStrict(localStorage.getItem(storageKey));
      } catch {
        setDataError(true);
        setNotice("专项记录暂时无法读取，请先导出备份核对。");
        return;
      }
      const explicitHelp =
        currentHelp === true ||
        hint ||
        Boolean(
          document.querySelector(".workspace .question-understanding[open]"),
        );
      const helped = explicitHelp || currentHelp === null;
      const correct = !skipped && picked === session.questions[index].answer;
      const nextScore = score + Number(correct);
      const timeSignature = JSON.stringify([
        session.id,
        index,
        skipped ? null : picked,
        helped,
      ]);
      if (pendingQuestionTime.current?.signature !== timeSignature)
        pendingQuestionTime.current = {
          signature: timeSignature,
          elapsed: sampledTime,
        };
      const draft: QuestionDraft = [
        index,
        skipped ? null : picked,
        helped ? 1 : 0,
        pendingQuestionTime.current.elapsed,
      ];
      const nextDrafts = [
        ...answerDrafts.filter((item) => item[0] !== index),
        ...(currentHelp !== null || explicitHelp ? [draft] : []),
      ].sort((a, b) => a[0] - b[0]);
      if (
        session.mode === "diagnostic" ||
        index === session.questions.length - 1
      ) {
        const selectedDrafts =
          session.mode === "diagnostic"
            ? nextDrafts.filter((item) => item[0] === index)
            : nextDrafts;
        const versions = selectedDrafts.map((item) => {
          const sourceId = session.sourceLessonIds[item[0]];
          return createQuestionVersion(
            sourceId,
            session.mode === "diagnostic"
              ? lessons.find((lesson) => lesson.id === sourceId)?.title ??
                sourceId
              : session.lesson.title,
            session.questions[item[0]],
          );
        });
        const responses: QuestionResponse[] = selectedDrafts.map(
          (item, position) => [
            session.mode === "diagnostic" ? 0 : item[0],
            questionVersionId(versions[position]),
            item[1],
            item[2],
            item[3],
          ],
        );
        const id =
          session.mode === "diagnostic" ? `${session.id}-${index}` : session.id;
        const facts = {
          id,
          lessonId:
            session.mode === "diagnostic"
              ? session.sourceLessonIds[index]
              : session.lesson.id,
          mode: session.mode,
          correct: session.mode === "diagnostic" ? Number(correct) : nextScore,
          total:
            session.mode === "diagnostic" ? 1 : session.questions.length,
          hinted: session.mode === "diagnostic" ? helped : usedHint || helped,
          ...(responses.length ? { responses } : {}),
        };
        const signature = JSON.stringify(facts);
        if (pendingAttempt.current?.signature !== signature)
          pendingAttempt.current = {
            signature,
            attempt: {
              ...facts,
              at:
                latest.attempts.find((item) => item.id === id)?.at ??
                new Date().toISOString(),
            },
          };
        if (!(await save(pendingAttempt.current.attempt, versions))) return;
      }
      if (
        !alive.current ||
        generation.current !== run ||
        localOwner() !== owner.current
      )
        return;
      if (skipped) setChoice(null);
      if (helped) setUsedHint(true);
      if (explicitHelp) setCurrentHelp(true);
      setAnswerDrafts(nextDrafts);
      setScore(nextScore);
      setCombo((c) => (correct ? c + 1 : 0));
      if (correct) playCorrectChime();
      setSubmitted(true);
      accepted = true;
    } catch {
      if (alive.current && generation.current === run)
        setNotice("本次逐题记录尚未保存，请核对备份后重试；当前选择仍保留。");
    } finally {
      savingRef.current = false;
      if (!accepted && timer && alive.current && generation.current === run) {
        try {
          if (localOwner() === owner.current) {
            timer.canResume = true;
            if (!document.hidden && !lifecycleHidden.current)
              timer.clock.resume(foregroundAt());
          }
        } catch {
          /* An unreadable identity must not resume measurement. */
        }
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
    window.scrollTo({ top: 0 });
  }

  const recommended = recommendedGrammarTask(state, now).lesson;
  const question = session?.questions[index];
  const diagnostic = session?.mode === "diagnostic";

  useEffect(() => {
    if (!session || finished || saving || !question) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.ctrlKey || event.metaKey || event.altKey) return;
      const target = event.target as HTMLElement | null;
      const tag = target?.tagName;
      if (
        tag === "INPUT" ||
        tag === "TEXTAREA" ||
        tag === "SELECT" ||
        tag === "BUTTON" ||
        target?.isContentEditable
      )
        return;
      if (!submitted && /^[1-4]$/.test(event.key)) {
        const picked = Number(event.key) - 1;
        if (picked < question.choices.length) {
          event.preventDefault();
          setChoice(picked);
          if (instantChoice) void answer(false, picked);
        }
        return;
      }
      if (event.key === "Enter") {
        if (submitted) {
          event.preventDefault();
          next();
        } else if (choice !== null) {
          event.preventDefault();
          void answer();
        }
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  });

  return (
    <section className="workspace grammar-workspace">
      <button className="text-button" onClick={closeGrammar}>
        {launch.daily ? "返回今日学习" : "返回学习地图"}
      </button>
      {cursorIssue && (
        <div role="alert" className="feedback">
          <p>{cursorIssue}</p>
          {session && !/另一页|账号/.test(cursorIssue) && (
            <button
              disabled={saving}
              onClick={() => {
                setCursorIssue(null);
                setCursorSaveVersion((value) => value + 1);
              }}
            >
              重试保存断点
            </button>
          )}
        </div>
      )}
      {dataError && (
        <p role="alert" className="feedback">
          专项记录暂时无法读取，原有数据未覆盖。请先导出备份核对，修复后再继续。
        </p>
      )}
      {saving && <p role="status">正在保存专项记录…</p>}
      {notice && (
        <p role="status" className="notice">
          {notice}
        </p>
      )}
      {!session ? (
        !ready ? <p role="status">正在准备专项练习…</p> : null
      ) : finished ? (
        <div className="result">
          <p className="eyebrow">这一步完成了</p>
          <h1>
            {score === session.questions.length
              ? "这次练习全部答对"
              : "找到需要巩固的地方了"}
          </h1>
          <p className="grammar-result-score">
            共 {session.questions.length} 题，答对 <strong>{score}</strong> 题。
          </p>
          <p>
            {diagnostic
              ? "这次诊断提供初步线索，应用会结合前置知识推荐需要巩固的小目标。"
              : usedHint
                ? "这次借助帮助完成，学习足迹已保存。再独立通过检查，就能提高巩固阶段。"
                : "学习结果已记录，下一次复习时间可以在学习地图查看。"}
          </p>
          {!diagnostic && <GrowthProgress receipt />}
          <div className="grammar-result-actions">
            {diagnostic ? (
              <button className="course-primary" onClick={startRecommendedGrammar}>
                开始补习 · {recommended.title}
              </button>
            ) : (
              <button className="secondary" onClick={startRecommendedGrammar}>
                {recommended.id !== session.lesson.id
                  ? `继续下一课 · ${recommended.title}`
                  : "再练一次巩固"}
              </button>
            )}
            <button
              className={diagnostic ? "secondary" : "course-primary"}
              onClick={closeGrammar}
            >
              {launch.daily ? "回到今日学习" : "回到学习地图"}
            </button>
          </div>
        </div>
      ) : (
        <>
          <p className="lesson-position">
            {diagnostic ? "基础诊断" : session.lesson.category} · {index + 1} /{" "}
            {session.questions.length}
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
          {session.mode === "practice" &&
            (index === 0 ? (
              <div className="lesson grammar-lesson-card">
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
            ) : (
              <details className="grammar-rule-recall">
                <summary>回看本课规则：{session.lesson.goal}</summary>
                <div className="lesson grammar-lesson-card">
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
              </details>
            ))}
          {question?.translation &&
            (session.mode === "practice" || hint || submitted) && (
              <p className="question-translation">{question.translation}</p>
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
          <fieldset className="grammar-choices" disabled={submitted || saving}>
            <legend lang="en">{question?.prompt}</legend>
            <div className="grammar-choice-bar">
              <label className="instant-choice-toggle">
                <input
                  type="checkbox"
                  checked={instantChoice}
                  onChange={(e) => {
                    const nextValue = e.currentTarget.checked;
                    setInstantChoice(nextValue);
                    writeInstantChoice(nextValue);
                  }}
                />
                点选即提交
              </label>
            </div>
            {question &&
              !saving &&
              (session.mode === "practice" || hint || submitted) && (
                <QuestionUnderstanding
                  key={question.prompt}
                  prompt={question.prompt}
                  wordMeanings={question.wordMeanings}
                  expanded={hint}
                  onExpand={() => {
                    if (!submitted && !savingRef.current) {
                      setUsedHint(true);
                      setCurrentHelp(true);
                    }
                  }}
                />
              )}

            {question?.choices.map((c, i) => (
              <label key={c} className={choice === i ? "selected" : ""}>
                <input
                  type="radio"
                  name="answer"
                  checked={choice === i}
                  onChange={() => {
                    setChoice(i);
                    if (instantChoice) void answer(false, i);
                  }}
                />
                <span lang="en">{c}</span>
              </label>
            ))}
          </fieldset>
          <div className="grammar-assist-row">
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
            {diagnostic && !submitted && (
              <button
                className="text-button"
                disabled={saving}
                onClick={() => {
                  void answer(true);
                }}
              >
                还没学过，先记录下来
              </button>
            )}
          </div>
          {hint && <p className="hint">{question?.hint}</p>}
          {submitted ? (
            <div className="feedback" role="status">
              <h3>
                {choice === question?.answer ? "答对了" : "再看一下这里"}
                {choice === question?.answer && combo >= 2 && (
                  <span className="combo-pill">连对 {combo} 题</span>
                )}
              </h3>
              <p>{question?.explanation}</p>
              <div className="sticky-action-bar">
                <button className="course-primary" onClick={next}>
                  {index === session.questions.length - 1
                    ? "查看学习结果"
                    : "继续下一题"}
                </button>
              </div>
            </div>
          ) : (
            <div className="sticky-action-bar">
              <button
                className="course-primary"
                disabled={saving || choice === null}
                onClick={() => answer()}
              >
                确认答案
              </button>
            </div>
          )}
        </>
      )}
    </section>
  );
}
