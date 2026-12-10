"use client";
import { useEffect, useRef, useState } from "react";
import dynamic from "next/dynamic";
import {
  claimLearningAudio,
  listenForOtherAudio,
} from "../modules/learning/audio-control";
import { newLearningId } from "../modules/learning/id";
import { localOwner } from "../modules/storage/identity";
import { writeLearningItem } from "../modules/storage/learning-store";
import SkillsOverview, { skillNames } from "./skills-overview";
import { wordFormTasks, nextWordFormTask } from "../modules/learning/word-form";
import { clozeTasks, clozeRecommendation } from "../modules/learning/cloze";
import { listeningRecommendation } from "../modules/learning/listening";
import {
  latestWritingRecord,
  writingWordCount,
} from "../modules/learning/writing";
import { oralResponseTasks } from "../modules/learning/oral-response";
import { readingRecommendation } from "../modules/learning/reading";
import { shortAnswerTasks } from "../modules/learning/short-answer";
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

const SentenceExpressionTraining = dynamic(
  () => import("./sentence-expression-training"),
  { loading: () => <p role="status">正在准备整句训练…</p> },
);
const OralResponseTraining = dynamic(() => import("./oral-response-training"), {
  loading: () => <p role="status">正在准备口头回应…</p>,
});
const WordFormTraining = dynamic(() => import("./word-form-training"), {
  loading: () => <p role="status">正在准备词形练习…</p>,
});
const ClozeTraining = dynamic(() => import("./cloze-training"), {
  loading: () => <p role="status">正在准备语篇选词…</p>,
});
const ShortAnswerTraining = dynamic(() => import("./short-answer-training"), {
  loading: () => <p role="status">正在准备阅读简答…</p>,
});
const SkillsListeningStage = dynamic(() => import("./skills-listening-stage"), {
  loading: () => <p role="status">正在准备听记练习…</p>,
});
const SkillsReadingStage = dynamic(() => import("./skills-reading-stage"), {
  loading: () => <p role="status">正在准备阅读练习…</p>,
});
const SkillsWritingStage = dynamic(() => import("./skills-writing-stage"), {
  loading: () => <p role="status">正在准备写作任务…</p>,
});

const storageKey = "english-skills-v1";
const stageEyebrows: Record<SkillKind, string> = {
  listening: "听记练习",
  reading: "阅读理解",
  "short-answer": "提取事实并简短回答",
  writing: "简短表达",
  "oral-response": "开口回应，再留下自评",
  cloze: "把词汇放回语篇理解",
  "word-form": "把单词放进句子，用对形式",
};

export default function SkillsTraining({
  onActiveChange,
  entryRequest,
  onDailyClose,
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
  const [savedWritingSignature, setSavedWritingSignature] = useState<
    string | null
  >(null);
  const savingRef = useRef(false);
  const alive = useRef(true);
  const owner = useRef("guest");
  const generation = useRef(0);
  const lockAbort = useRef<AbortController | null>(null);
  const pendingSingle = useRef<SkillRecord | null>(null);
  const restoredWritingAssisted = useRef(false);
  const pendingWriting = useRef<{
    signature: string;
    record: SkillRecord;
  } | null>(null);
  const [taskIndex, setTaskIndex] = useState(0);
  const [active, setActive] = useState<SkillKind | null>(null);
  const [answer, setAnswer] = useState("");
  const [choice, setChoice] = useState<number | null>(null);
  const [taskRun, setTaskRun] = useState(0);
  const [clozeReason, setClozeReason] = useState("");
  const [listeningReason, setListeningReason] = useState("");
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
    try {
      owner.current = localOwner();
    } catch {
      setRecordsError(true);
    }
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
      try {
        setRecords(readSkillRecordsStrict(localStorage.getItem(storageKey)));
        setRecordsError(false);
      } catch {
        setRecordsError(true);
      } finally {
        setRecordsReady(true);
      }
    };
    refresh();
    window.addEventListener("storage", refresh);
    window.addEventListener("english-learning-change", refresh);
    return () => {
      window.removeEventListener("storage", refresh);
      window.removeEventListener("english-learning-change", refresh);
    };
  }, [active]);

  const consumedEntry = useRef<number | null>(null);
  useEffect(() => {
    if (
      !entryRequest ||
      consumedEntry.current === entryRequest.id ||
      !recordsReady ||
      recordsError
    )
      return;
    consumedEntry.current = entryRequest.id;
    begin(entryRequest.kind);
  }, [entryRequest, recordsReady, recordsError]);

  function exportRawRecords() {
    try {
      const raw = localStorage.getItem(storageKey);
      if (raw === null) {
        setNotice("当前未找到原始训练记录。");
        return;
      }
      const url = URL.createObjectURL(
        new Blob(
          [
            JSON.stringify(
              {
                version: 1,
                kind: "unverified-skill-records",
                exportedAt: new Date().toISOString(),
                raw,
              },
              null,
              2,
            ),
          ],
          { type: "application/json" },
        ),
      );
      const link = document.createElement("a");
      link.href = url;
      link.download = `english-skills-recovery-${new Date().toISOString().slice(0, 10)}.json`;
      link.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      setNotice("原始训练记录已导出，可保留文件核对。");
    } catch {
      setNotice("原始训练记录无法导出，请检查浏览器存储设置。");
    }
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
      if (localOwner() !== owner.current) {
        setNotice("学习账号已变化，请刷新后重新进入训练。");
        return;
      }
      current = readSkillRecordsStrict(localStorage.getItem(storageKey));
      setRecords(current);
    } catch {
      setRecordsError(true);
      return;
    }
    stopAudio();
    generation.current++;
    lockAbort.current?.abort();
    pendingSingle.current = null;
    pendingWriting.current = null;
    restoredWritingAssisted.current = false;
    setSavedWritingSignature(null);
    setTaskRun((value) => value + 1);
    const clozeNext = clozeRecommendation(current);
    if (kind === "cloze")
      setClozeReason(
        repeat
          ? "看懂上下文后再练这一篇，本次记为纠错练习。"
          : clozeNext.reason,
      );
    const listeningNext = listeningRecommendation(current, listeningTasks);
    if (kind === "listening")
      setListeningReason(
        repeat
          ? "看懂文字稿后再听这一组，本次记为纠错练习。"
          : listeningNext.reason,
      );
    const readingNext = readingRecommendation(current, readingTasks);
    if (kind === "reading")
      setReadingReason(
        repeat
          ? "看懂原文依据后再练这题，本次记为纠错练习。"
          : readingNext.reason,
      );
    const wordFormNext = nextWordFormTask(current);
    if (kind === "word-form")
      setWordFormReason(
        repeat
          ? "看懂变化后再试一次；这次会记为纠错练习。"
          : wordFormNext.reason,
      );
    const count = current.filter((record) => record.kind === kind).length;
    if (!repeat)
      setTaskIndex(
        kind === "word-form"
          ? wordFormNext.index
          : kind === "reading"
            ? readingNext.index
            : kind === "listening"
              ? listeningNext.index
              : kind === "cloze"
                ? clozeNext.index
                : kind === "oral-response"
                  ? nextSkillTaskIndex(
                      current,
                      "oral-response",
                      oralResponseTasks,
                    )
                  : kind === "writing"
                    ? nextSkillTaskIndex(current, "writing", writingTasks)
                    : count %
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
    setPlays(0);
    setHeard(false);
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
        : active === "oral-response"
          ? oralResponseTasks[taskIndex % oralResponseTasks.length].id
          : active === "word-form"
            ? wordFormTasks[taskIndex % wordFormTasks.length].id
            : active === "cloze"
              ? clozeTasks[taskIndex % clozeTasks.length].id
              : writingTask.id;

  async function saveMany(additions: SkillRecord[]): Promise<boolean> {
    if (!active || savingRef.current || !additions.length) return false;
    const run = generation.current;
    const expectedOwner = owner.current;
    const controller = new AbortController();
    lockAbort.current = controller;
    savingRef.current = true;
    setSaving(true);
    setNotice("");
    const timeout = setTimeout(() => controller.abort(), 5000);
    try {
      const batch = readSkillRecordsStrict(JSON.stringify(additions));
      const write = () => {
        if (
          !alive.current ||
          generation.current !== run ||
          localOwner() !== expectedOwner
        )
          throw new Error("学习账号或任务已变化，本次未保存。");
        let raw = localStorage.getItem(storageKey);
        try {
          readSkillRecordsStrict(raw);
        } catch (error) {
          setRecordsError(true);
          throw error;
        }
        let next: SkillRecord[] = [];
        for (const record of batch) {
          next = appendSkillRecord(raw, record);
          raw = JSON.stringify(next);
        }
        writeLearningItem(storageKey, JSON.stringify(next));
        return next;
      };
      const next = navigator.locks
        ? await navigator.locks.request(
            `english-skills:${expectedOwner}`,
            { signal: controller.signal },
            write,
          )
        : write();
      if (
        !alive.current ||
        generation.current !== run ||
        localOwner() !== expectedOwner
      )
        return false;
      setRecords(next);
      setRecordsError(false);
      setNotice("训练记录已保存。");
      return true;
    } catch {
      if (alive.current && generation.current === run)
        setNotice("本次记录尚未保存，请重试；当前输入仍在本页。");
      return false;
    } finally {
      clearTimeout(timeout);
      if (lockAbort.current === controller) lockAbort.current = null;
      savingRef.current = false;
      if (alive.current) setSaving(false);
    }
  }

  function save(record: SkillRecord): Promise<boolean> {
    return saveMany([record]);
  }

  function usedHelp() {
    return (
      assisted ||
      (active === "writing" && restoredWritingAssisted.current) ||
      Boolean(
        document.querySelector(
          ".skills-section .workspace details.learning-help[open]",
        ),
      )
    );
  }

  async function submit(correct: boolean) {
    if (savingRef.current || result !== null || !active) return;
    const helped = usedHelp();
    if (helped) setAssisted(true);
    if (pendingSingle.current && pendingSingle.current.assisted !== helped)
      pendingSingle.current = null;
    pendingSingle.current ??= {
      id: newLearningId(),
      kind: active,
      taskId,
      at: new Date().toISOString(),
      correct,
      assisted: helped,
      text: active === "listening" ? answer : undefined,
    };
    if (await save(pendingSingle.current)) {
      stopAudio();
      setResult(correct);
    }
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
        setBusy(false);
        setHeard(true);
      }
    };
    player.onerror = failed;
    playbackTimeout.current = setTimeout(
      failed,
      listeningTask.noticeId ? 60000 : 20000,
    );
    setPlays(plays + 1);
    void player.play().catch(failed);
  }

  const wordCount = writingWordCount(writing);
  const writingSignature = JSON.stringify({
    taskId: writingTask.id,
    text: writing,
    checklist: covered,
    assisted,
  });

  async function saveWriting() {
    if (savingRef.current || !writing.trim()) return;
    const helped = usedHelp();
    if (helped) setAssisted(true);
    const signature = JSON.stringify({
      taskId: writingTask.id,
      text: writing,
      checklist: covered,
      assisted: helped,
    });
    if (signature === savedWritingSignature) return;
    if (pendingWriting.current?.signature !== signature)
      pendingWriting.current = {
        signature,
        record: {
          id: newLearningId(),
          kind: "writing",
          taskId: writingTask.id,
          at: new Date().toISOString(),
          correct: null,
          assisted: helped,
          wordCount,
          text: writing,
          contentChecklist: [...covered],
        },
      };
    if (await save(pendingWriting.current.record))
      setSavedWritingSignature(signature);
  }

  function markHelp() {
    if (savingRef.current) return;
    pendingSingle.current = null;
    if (active === "writing") setNotice("");
    setAssisted(true);
  }

  const latestWriting = latestWritingRecord(records, writingTask.id);

  function restoreWritingDraft() {
    try {
      if (savingRef.current || writing.trim()) return;
      if (localOwner() !== owner.current) {
        setNotice("学习账号已变化，请刷新后重新进入训练。");
        return;
      }
      const current = readSkillRecordsStrict(localStorage.getItem(storageKey));
      const draft = latestWritingRecord(current, writingTask.id);
      if (!draft) {
        setNotice("当前没有这题可恢复的已保存草稿。");
        return;
      }
      if (localOwner() !== owner.current) return;
      setRecords(current);
      restoredWritingAssisted.current = draft.assisted;
      setAssisted((previous) => previous || draft.assisted);
      setWriting(draft.text!);
      setCovered([false, false, false]);
      setDraftRestored(true);
    } catch {
      setRecordsError(true);
      setNotice("草稿记录暂时无法核对，当前输入未修改。");
    }
  }

  if (sentenceMode)
    return (
      <section className="skills-section">
        <SentenceExpressionTraining onClose={() => setSentenceMode(false)} />
      </section>
    );

  return (
    <section className="skills-section">
      {recordsError && (
        <aside role="alert" className="notice">
          <p>
            训练记录暂时无法读取，原始数据已保留，进度暂不显示。请先导出文件核对。
          </p>
          <button onClick={exportRawRecords}>导出原始训练记录</button>
          <p>此文件用于核对，不能直接作为学习备份导入。</p>
        </aside>
      )}
      {saving && <p role="status">正在保存本次训练…</p>}
      {!active ? (
        <SkillsOverview
          records={records}
          recordsReady={recordsReady}
          recordsError={recordsError}
          saving={saving}
          onBegin={(kind) => begin(kind)}
          onStartSentences={() => setSentenceMode(true)}
        />
      ) : (
        <section className="workspace skills-workspace" key={taskRun}>
          <button
            className="text-button"
            onClick={() => {
              generation.current++;
              lockAbort.current?.abort();
              pendingSingle.current = null;
              pendingWriting.current = null;
              stopAudio();
              setActive(null);
              if (entryRequest) onDailyClose?.();
            }}
          >
            {entryRequest ? "返回今日学习" : "回到能力训练"}
          </button>
          <p className="lesson-position">{stageEyebrows[active]}</p>
          <h1>{skillNames[active]}</h1>
          {active === "oral-response" && (
            <OralResponseTraining
              taskId={taskId}
              saving={saving}
              onSave={save}
              onNext={() => begin("oral-response")}
            />
          )}
          {active === "word-form" && (
            <WordFormTraining
              reason={wordFormReason}
              taskId={taskId}
              saving={saving}
              retryAssisted={assisted}
              onSave={save}
              onResult={setResult}
              onNext={(repeat) => begin("word-form", repeat)}
            />
          )}
          {active === "cloze" && (
            <p className="scope-note" aria-label="语篇词汇安排">
              {clozeReason}
            </p>
          )}
          {active === "cloze" && (
            <ClozeTraining
              saving={saving}
              textId={clozeTasks[taskIndex % clozeTasks.length].textId}
              retryAssisted={assisted}
              onSave={saveMany}
              onResult={setResult}
              onNext={(repeat) => begin("cloze", repeat)}
            />
          )}
          {active === "short-answer" && (
            <ShortAnswerTraining
              saving={saving}
              records={records}
              onSave={save}
            />
          )}
          {active === "listening" && (
            <SkillsListeningStage
              task={listeningTask}
              reason={listeningReason}
              saving={saving}
              busy={busy}
              plays={plays}
              heard={heard}
              assisted={assisted}
              result={result}
              answer={answer}
              onPlay={play}
              onChangeAnswer={(value) => {
                pendingSingle.current = null;
                setAnswer(value);
              }}
              onMarkHelp={markHelp}
              onSubmitSingle={(correct) => void submit(correct)}
              onSaveMany={saveMany}
              onNoticeResult={(correct) => {
                stopAudio();
                setResult(correct);
              }}
              onNext={(repeat) => begin("listening", repeat)}
            />
          )}
          {active === "reading" && (
            <SkillsReadingStage
              task={readingTask}
              reason={readingReason}
              saving={saving}
              choice={choice}
              result={result}
              onMarkHelp={markHelp}
              onSelectChoice={(index) => {
                pendingSingle.current = null;
                setChoice(index);
              }}
              onSubmit={(correct) => void submit(correct)}
              onNext={(repeat) => begin("reading", repeat)}
            />
          )}
          {active === "writing" && (
            <SkillsWritingStage
              task={writingTask}
              records={records}
              expectedOwner={owner.current}
              latestWriting={latestWriting}
              draftRestored={draftRestored}
              writing={writing}
              wordCount={wordCount}
              covered={covered}
              saving={saving}
              isSavedCurrent={savedWritingSignature === writingSignature}
              onRestoreDraft={restoreWritingDraft}
              onMarkHelp={markHelp}
              onAddStarterLine={(sentence) => {
                markHelp();
                setNotice("");
                setWriting((previous) =>
                  previous.trim()
                    ? `${previous.trimEnd()}\n${sentence}`
                    : sentence,
                );
              }}
              onChangeWriting={(value) => {
                setNotice("");
                setWriting(value);
              }}
              onToggleCovered={(index, checked) => {
                setNotice("");
                setCovered(
                  covered.map((value, i) => (i === index ? checked : value)),
                );
              }}
              onSaveWriting={() => void saveWriting()}
            />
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
