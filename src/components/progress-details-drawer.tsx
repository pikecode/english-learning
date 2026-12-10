"use client";
import { useEffect, useRef, useState } from "react";
import { commitGrammar } from "../modules/storage/grammar-store";
import { localOwner } from "../modules/storage/identity";
import { lessons, type Lesson } from "../modules/learning/content";
import {
  appendReviewConfidence,
  type ReviewConfidence,
} from "../modules/learning/grammar-confidence";
import {
  emptyState,
  readStateStrict,
  StaleAttemptError,
  type State,
} from "../modules/learning/progress";
import {
  readGrammarCursorStrict,
  type GrammarCursor,
} from "../modules/learning/grammar-session";
import LearningOverview from "./learning-overview";
import WordBankProgress from "./word-bank-progress";
import KnowledgeMap from "./knowledge-map";
import GrammarHistory from "./grammar-history";
import LearningBackup from "./learning-backup";

const storageKey = "english-learning-v1";
const cursorKey = "english-grammar-session-v1";

export default function ProgressDetailsDrawer({
  active,
  inWordBank,
  dataVersion,
  serverBackupReady,
  openBackupRequest,
  onResumeGrammar,
  onStartRecommendedGrammar,
  onStartDiagnostic,
  onStartLesson,
  onDataChanged,
}: {
  active: boolean;
  inWordBank: boolean;
  dataVersion: number;
  serverBackupReady: boolean;
  openBackupRequest: number;
  onResumeGrammar: () => void;
  onStartRecommendedGrammar: () => void;
  onStartDiagnostic: () => void;
  onStartLesson: (lesson: Lesson, mode: "practice" | "review") => void;
  onDataChanged: () => void;
}) {
  const [state, setState] = useState<State>(emptyState);
  const [ready, setReady] = useState(false);
  const [dataError, setDataError] = useState(false);
  const [cursorIssue, setCursorIssue] = useState<string | null>(null);
  const [grammarCursor, setGrammarCursor] = useState<GrammarCursor | null>(
    null,
  );
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState("");
  const [now, setNow] = useState(0);
  const drawerRef = useRef<HTMLDetailsElement | null>(null);
  const savingRef = useRef(false);
  const alive = useRef(true);
  const owner = useRef("guest");
  const lockAbort = useRef<AbortController | null>(null);
  const handledBackup = useRef(0);

  useEffect(() => {
    alive.current = true;
    const refresh = () => {
      try {
        owner.current = localOwner();
        setState(readStateStrict(localStorage.getItem(storageKey)));
        setDataError(false);
      } catch {
        setDataError(true);
      }
      try {
        setGrammarCursor(readGrammarCursorStrict(localStorage.getItem(cursorKey)));
        setCursorIssue(null);
      } catch {
        setCursorIssue(
          "专项断点暂时无法读取，原有数据未覆盖。请先导出备份核对。",
        );
      }
      setNow(Date.now());
      setReady(true);
    };
    refresh();
    window.addEventListener("storage", refresh);
    window.addEventListener("english-learning-change", refresh);
    return () => {
      alive.current = false;
      lockAbort.current?.abort();
      window.removeEventListener("storage", refresh);
      window.removeEventListener("english-learning-change", refresh);
    };
  }, [dataVersion]);

  useEffect(() => {
    if (!active || openBackupRequest === 0 || openBackupRequest === handledBackup.current)
      return;
    handledBackup.current = openBackupRequest;
    if (drawerRef.current) drawerRef.current.open = true;
    requestAnimationFrame(() => {
      const target = document.getElementById("learning-backup");
      if (target instanceof HTMLDetailsElement) {
        target.open = true;
        target.scrollIntoView({ block: "start" });
        target.focus({ preventScroll: true });
      }
    });
  }, [active, openBackupRequest]);

  async function saveConfidence(event: ReviewConfidence): Promise<boolean> {
    if (savingRef.current) return false;
    savingRef.current = true;
    const expectedOwner = owner.current;
    const controller = new AbortController();
    lockAbort.current = controller;
    const timeout = setTimeout(() => controller.abort(), 5000);
    setSaving(true);
    setNotice("");
    const isActive = () => alive.current && localOwner() === expectedOwner;
    try {
      const write = () =>
        commitGrammar(
          expectedOwner,
          (latest) => appendReviewConfidence(latest, event),
          isActive,
          controller.signal,
        );
      const next = navigator.locks
        ? await navigator.locks.request(
            `english-grammar:${expectedOwner}`,
            { signal: controller.signal },
            write,
          )
        : await write();
      if (!isActive()) return false;
      setState(next);
      setDataError(false);
      setNow(Date.now());
      onDataChanged();
      return true;
    } catch (error) {
      if (alive.current) {
        if (error instanceof Error && /专项.*(格式|冲突)/.test(error.message))
          setDataError(true);
        setNotice(
          error instanceof StaleAttemptError
            ? error.message
            : "本次回顾自评尚未保存，请重试。",
        );
      }
      return false;
    } finally {
      clearTimeout(timeout);
      if (lockAbort.current === controller) lockAbort.current = null;
      savingRef.current = false;
      if (alive.current) setSaving(false);
    }
  }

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
    <details ref={drawerRef} className="progress-drawer" hidden={!active}>
      <summary>查看专项记录与复习</summary>
      {cursorIssue && (
        <div role="alert" className="feedback">
          <p>{cursorIssue}</p>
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
      {!dataError && (
        <LearningOverview key={dataVersion} active={active} />
      )}
      <WordBankProgress
        key={`word-progress-${dataVersion}`}
        active={active && !inWordBank}
      />
      <h2 className="review-history-title">巩固与练习</h2>
      <div className="practice-entry">
        {grammarCursor && (
          <button
            className="resume-grammar"
            disabled={dataError || saving}
            onClick={onResumeGrammar}
          >
            继续上次专项 ·{" "}
            {grammarCursor.session.mode === "diagnostic"
              ? "基础诊断"
              : grammarCursor.session.lesson.title}
          </button>
        )}
        <button
          disabled={!ready || dataError || saving}
          onClick={onStartRecommendedGrammar}
        >
          词汇语法专项练习
        </button>
        <button
          className="secondary"
          disabled={!ready || dataError || saving}
          onClick={onStartDiagnostic}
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
                <div key={d.label} className={d.count ? "active-day" : ""}>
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
                className={m.unlocked ? "milestone unlocked" : "milestone"}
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
      {!dataError && (
        <KnowledgeMap
          state={state}
          ready={ready}
          onStart={(lesson) => {
            onStartLesson(
              lesson,
              state.progress[lesson.id] ? "review" : "practice",
            );
            window.scrollTo({ top: 0 });
          }}
        />
      )}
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
                <GrammarHistory
                  key={a.id}
                  attempt={a}
                  versions={state.questionVersions}
                  confidence={state.reviewConfidence}
                  onConfidence={saveConfidence}
                  saving={saving}
                />
              ))}
          </ul>
        )}
      </section>
      <LearningBackup allowServer={serverBackupReady} />
    </details>
  );
}
