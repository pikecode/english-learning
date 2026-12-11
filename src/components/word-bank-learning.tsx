"use client";
import { wordGrowthPoints } from "../modules/learning/growth";
import { newLearningId } from "../modules/learning/id";
import { useEffect, useImperativeHandle, useMemo, useRef, useState, type Ref } from "react";
import { claimLearningAudio, listenForOtherAudio } from "../modules/learning/audio-control";
import {
  bankFoundationProgress,
  bankQueueIds,
  bankReviewKind,
  emptyWordBank,
  learnBankWord,
  nextWordRoundMeta,
  readWordBank,
  reviewBankWord,
  wordBankKey,
  wordBankScope,
  wordBankTotal,
  type WordBankState,
} from "../modules/learning/word-bank-meta";
import {
  loadShardedWordEntries,
  shardMeaningChoices,
  shardRoundFeedback,
  shardSpelling,
  shardSpellingContext,
  shardSpellingHint,
  shardSpellingInstruction,
  type SavedWordStep,
  type WordBankEntry,
} from "../modules/learning/word-bank-shards";
import { writeLearningItem } from "../modules/storage/learning-store";
import { localOwner } from "../modules/storage/identity";
import { runWithOwnerLock } from "../modules/client/locked-storage";
import { readAudioSpeed } from "../modules/client/audio-player";
import {
  playCorrectChime,
  playUnlockFanfare,
} from "../modules/client/sound-fx";
import {
  readInstantChoice,
  subscribeInstantChoice,
  writeInstantChoice,
} from "../modules/client/preferences";
import AudioSpeedToggle from "./audio-speed-toggle";
import StudyIcon from "./study-icons";

type Mode = "learn" | "meaning" | "spelling";
const preferenceKey = "english-wordbank-auto-audio-v1";

function modeFor(state: WordBankState, id: string): Mode {
  const evidence = state.entries[id];
  return !evidence ? "learn" : bankReviewKind(evidence) === 1 ? "spelling" : "meaning";
}

export type WordBankStart = { start: () => boolean };

export default function WordBankLearning({
  onActiveChange,
  startRef,
  entryRequest = 0,
}: {
  onActiveChange: (active: boolean) => void;
  startRef?: Ref<WordBankStart>;
  entryRequest?: number;
}) {
  const [state, setState] = useState<WordBankState>(emptyWordBank);
  const [queue, setQueue] = useState<WordBankEntry[]>([]);
  const [pool, setPool] = useState<WordBankEntry[]>([]);
  const [loadingShard, setLoadingShard] = useState(false);
  const [index, setIndex] = useState(0);
  const [mode, setMode] = useState<Mode>("learn");
  const [answer, setAnswer] = useState("");
  const [help, setHelp] = useState(false);
  const [result, setResult] = useState<string | null>(null);
  const [notice, setNotice] = useState("");
  const [saving, setSaving] = useState(false);
  const [ready, setReady] = useState(false);
  const [automatic, setAutomatic] = useState(true);
  const [instantChoice, setInstantChoice] = useState(false);
  const [playing, setPlaying] = useState(false);
  const [complete, setComplete] = useState(false);
  const [savedSteps, setSavedSteps] = useState<SavedWordStep[]>([]);
  const [flash, setFlash] = useState<{
    items: WordBankEntry[];
    idx: number;
    picked: string | null;
    correctCount: number;
    combo: number;
    done: boolean;
  } | null>(null);
  const entriesById = useMemo(
    () => new Map(queue.map((item) => [item.id, item])),
    [queue],
  );
  const feedback = shardRoundFeedback(savedSteps, entriesById);
  const round = feedback.counts;
  const lastStep = feedback.cards.at(-1);
  const cardTop = useRef<HTMLElement | null>(null);
  const audio = useRef<HTMLAudioElement | null>(null);
  const audioRun = useRef(0);
  const audioTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const owner = useRef("");
  const alive = useRef(true);
  const session = useRef(0);
  const pending = useRef(false);
  const handledEntry = useRef(0);
  const event = useRef<{ id: string; at: number } | null>(null);
  const entry = queue[index];
  const reviewing = mode !== "learn";
  const spelling = mode === "spelling";
  const active = queue.length > 0;
  const spellingContext = entry && shardSpellingContext(entry);

  useImperativeHandle(startRef, () => ({
    start: () => {
      if (!ready || active || pending.current || loadingShard) return false;
      void start();
      return true;
    },
  }));

  useEffect(() => {
    alive.current = true;
    try {
      setAutomatic(localStorage.getItem(preferenceKey) !== "off");
      setInstantChoice(readInstantChoice());
    } catch {
      /* Device preference is optional. */
    }
    if (!("switch" in HTMLInputElement.prototype))
      void import("input-switch-polyfill").catch(() => {
        /* The labelled checkbox remains usable. */
      });
    try {
      owner.current = localOwner();
      const loaded = readWordBank(localStorage.getItem(wordBankKey));
      if (!loaded) throw Error();
      setState(loaded);
      setReady(true);
    } catch {
      setNotice("词卡记录读取失败，请先在我的进步中检查备份。");
    }
    const unsubscribe = listenForOtherAudio("wordbank", stopAudio);
    const unlistenInstant = subscribeInstantChoice(setInstantChoice);
    return () => {
      alive.current = false;
      session.current++;
      unsubscribe();
      unlistenInstant();
      stopAudio();
      audio.current?.removeAttribute("src");
      audio.current?.load();
      audio.current = null;
    };
  }, []);

  useEffect(() => {
    if (active) cardTop.current?.scrollIntoView({ block: "start" });
  }, [active, index, complete]);

  useEffect(() => {
    if (
      !entryRequest ||
      entryRequest === handledEntry.current ||
      !ready ||
      active ||
      pending.current ||
      loadingShard
    )
      return;
    handledEntry.current = entryRequest;
    void start();
  }, [entryRequest, ready, active, loadingShard]);

  function stopAudio() {
    audioRun.current++;
    if (audioTimer.current) clearTimeout(audioTimer.current);
    audioTimer.current = null;
    if (audio.current) {
      audio.current.onended = null;
      audio.current.onerror = null;
      audio.current.pause();
    }
    window.speechSynthesis?.cancel();
    if (alive.current) setPlaying(false);
  }

  function listen(target: WordBankEntry = entry) {
    if (!target || !alive.current) return;
    claimLearningAudio("wordbank");
    stopAudio();
    const run = audioRun.current;
    const clip = audio.current ?? new Audio();
    audio.current = clip;
    const current = () => alive.current && run === audioRun.current;
    const files = [
      "word.m4a",
      ...target.sentences.map((_, position) => `sentence-${position}.m4a`),
    ];
    function failed(error?: unknown) {
      if (!current()) return;
      stopAudio();
      if (error instanceof DOMException && error.name === "NotAllowedError") {
        setNotice(
          "浏览器暂未允许自动朗读，可以点“听词和例句”重听，也可以继续看例句学习。",
        );
        return;
      }
      setNotice("本地音频暂时无法播放，尝试设备朗读；也可以继续看例句学习。");
      if (!window.speechSynthesis) return;
      const fallbackRun = audioRun.current;
      const speech = new SpeechSynthesisUtterance(
        [target.term, ...target.sentences.map((sentence) => sentence.en)].join(
          ". ",
        ),
      );
      speech.lang = "en-GB";
      speech.rate = readAudioSpeed() === 0.8 ? 0.72 : 0.85;
      speech.onstart = () => {
        if (alive.current && fallbackRun === audioRun.current) setPlaying(true);
      };
      const finish = () => {
        if (alive.current && fallbackRun === audioRun.current) stopAudio();
      };
      speech.onend = finish;
      speech.onerror = finish;
      audioTimer.current = setTimeout(finish, 20000);
      window.speechSynthesis.speak(speech);
    }
    function play(position: number) {
      if (!current()) return;
      if (audioTimer.current) clearTimeout(audioTimer.current);
      if (position === files.length) {
        setPlaying(false);
        audioTimer.current = null;
        return;
      }
      const url = new URL(
        `/audio/word-bank/${target.id}/${files[position]}`,
        window.location.href,
      ).href;
      clip.src = url;
      clip.playbackRate = readAudioSpeed();
      audioTimer.current = setTimeout(() => failed(), 15000);
      clip.onended = () => {
        if (current() && clip.src === url && clip.ended) play(position + 1);
      };
      clip.onerror = () => {
        if (current() && clip.src === url && clip.error) failed();
      };
      void clip
        .play()
        .then(() => {
          if (current() && !clip.paused) setPlaying(true);
        })
        .catch(failed);
    }
    play(0);
  }

  function playWordOnly(target: WordBankEntry) {
    if (!target || !alive.current) return;
    claimLearningAudio("wordbank");
    stopAudio();
    const run = audioRun.current;
    const clip = audio.current ?? new Audio();
    audio.current = clip;
    const current = () => alive.current && run === audioRun.current;
    const url = new URL(`/audio/word-bank/${target.id}/word.m4a`, window.location.href).href;
    clip.src = url;
    clip.playbackRate = readAudioSpeed();
    clip.onended = () => {
      if (current()) setPlaying(false);
    };
    clip.onerror = () => {
      if (current()) setPlaying(false);
    };
    void clip
      .play()
      .then(() => {
        if (current() && !clip.paused) setPlaying(true);
      })
      .catch(() => {
        if (current()) setPlaying(false);
      });
  }

  function startFlashRecap() {
    if (!queue.length) return;
    const items = [...queue];
    setFlash({ items, idx: 0, picked: null, correctCount: 0, combo: 0, done: false });
    playWordOnly(items[0]);
  }

  function pickFlashChoice(choiceText: string) {
    if (!flash || flash.done || flash.picked !== null) return;
    const currentWord = flash.items[flash.idx];
    const ok = choiceText === currentWord.meaning;
    if (ok) playCorrectChime();
    setFlash({
      ...flash,
      picked: choiceText,
      correctCount: flash.correctCount + Number(ok),
      combo: ok ? flash.combo + 1 : 0,
    });
  }

  function nextFlashItem() {
    if (!flash) return;
    stopAudio();
    if (flash.idx + 1 >= flash.items.length) {
      if (flash.correctCount === flash.items.length) playUnlockFanfare();
      setFlash({ ...flash, done: true });
      return;
    }
    const nextIdx = flash.idx + 1;
    setFlash({ ...flash, idx: nextIdx, picked: null });
    playWordOnly(flash.items[nextIdx]);
  }

  async function start() {
    if (pending.current || loadingShard) return false;
    try {
      if (owner.current !== localOwner()) throw Error();
      const latest = readWordBank(localStorage.getItem(wordBankKey));
      if (!latest) throw Error();
      setState(latest);
      const nextIds = bankQueueIds(latest, Date.now());
      if (!nextIds.length) {
        setNotice("今天的词卡已完成，到期后再来复习。已学习的词卡仍保留记录。");
        return false;
      }
      stopAudio();
      const loadSession = ++session.current;
      setLoadingShard(true);
      setNotice("");
      const { entries: next, pool: loadedPool } =
        await loadShardedWordEntries(nextIds);
      if (!alive.current || session.current !== loadSession) return false;
      if (!next.length) throw Error();
      const nextMode = modeFor(latest, next[0].id);
      setPool(loadedPool);
      setMode(nextMode);
      setQueue(next);
      setIndex(0);
      setAnswer("");
      setHelp(false);
      setResult(null);
      setComplete(false);
      setFlash(null);
      setSavedSteps([]);
      setNotice("");
      event.current = null;
      onActiveChange(true);
      if (automatic && nextMode === "learn") listen(next[0]);
      return true;
    } catch {
      if (alive.current)
        setNotice("无法读取词卡内容或记录，请检查网络或浏览器存储后重试。");
      return false;
    } finally {
      if (alive.current) setLoadingShard(false);
    }
  }

  function close() {
    session.current++;
    stopAudio();
    setQueue([]);
    setComplete(false);
    setFlash(null);
    onActiveChange(false);
  }

  function advance(nextState = state) {
    stopAudio();
    setAnswer("");
    setHelp(false);
    setResult(null);
    event.current = null;
    if (index + 1 === queue.length) {
      setNotice("");
      setComplete(true);
      return;
    }
    const nextEntry = queue[index + 1];
    const nextMode = modeFor(nextState, nextEntry.id);
    setMode(nextMode);
    setIndex(index + 1);
    if (automatic && nextMode === "learn") listen(nextEntry);
  }

  async function commit(overrideAnswer?: string) {
    const selectedAnswer = overrideAnswer ?? answer;
    if (!entry || pending.current || result || complete) return;
    if (reviewing && !selectedAnswer.trim()) return;
    pending.current = true;
    setSaving(true);
    setNotice("");
    const currentSession = session.current;
    const stillActive = () =>
      alive.current && session.current === currentSession;
    try {
      event.current ??= { id: newLearningId(), at: Date.now() };
      const currentEvent = event.current;
      const write = () => {
        if (!stillActive() || owner.current !== localOwner()) throw Error();
        const latest = readWordBank(localStorage.getItem(wordBankKey));
        if (!latest) throw Error();
        const correct = spelling
          ? shardSpelling(entry, selectedAnswer)
          : selectedAnswer === entry.meaning;
        const next = reviewing
          ? reviewBankWord(latest, entry.id, [
              currentEvent.id,
              currentEvent.at,
              spelling ? 1 : 0,
              correct ? 1 : 0,
              help ? 1 : 0,
            ])
          : learnBankWord(latest, entry.id, currentEvent.at);
        if (next === latest) {
          event.current = null;
          throw new Error("stale-word-card");
        }
        writeLearningItem(wordBankKey, JSON.stringify(next));
        return { next, correct };
      };
      const outcome = await runWithOwnerLock(
        `english-wordbank:${owner.current}`,
        write,
        { timeoutMs: 5000 },
      );
      if (!stillActive()) return;
      setState(outcome.next);
      const category = !reviewing
        ? "learned"
        : !outcome.correct
          ? "needsPractice"
          : help
            ? "assisted"
            : "independent";
      setSavedSteps((previous) =>
        previous.some((step) => step.eventId === currentEvent.id)
          ? previous
          : [
              ...previous,
              {
                eventId: currentEvent.id,
                wordId: entry.id,
                outcome: category,
                mode,
              },
            ],
      );
      if (!reviewing) {
        setNotice("已记录学过。隔天再独立检查，不急着记牢。");
        advance(outcome.next);
      } else {
        stopAudio();
        if (outcome.correct) playCorrectChime();
        setResult(
          !outcome.correct
            ? `再记一次：${entry.term} · ${entry.meaning}。下次继续巩固。`
            : help
              ? "借助帮助完成，已记录学习，稍后再独立试试。"
              : "独立答对了，下次复习时间已记录。",
        );
      }
    } catch {
      if (stillActive())
        setNotice("本次记录尚未保存，请重试；页面会保留当前答案。");
    } finally {
      pending.current = false;
      if (alive.current) setSaving(false);
    }
  }

  function changeAutomatic(checked: boolean) {
    setAutomatic(checked);
    try {
      localStorage.setItem(preferenceKey, checked ? "on" : "off");
    } catch {
      setNotice("朗读设置本次有效，浏览器暂未保存此偏好。");
    }
    if (!checked) stopAudio();
    else if (active && !reviewing && !complete) listen(entry);
  }

  function changeInstantChoice(checked: boolean) {
    setInstantChoice(checked);
    writeInstantChoice(checked);
  }

  const upcoming = nextWordRoundMeta(state, Date.now());
  const foundation = bankFoundationProgress(state);
  const started = Object.keys(state.entries).length;
  const consolidated = Object.values(state.entries).filter(
    (item) => item[2] === 3,
  ).length;
  const choices = useMemo(
    () =>
      entry && reviewing && !spelling && !result
        ? shardMeaningChoices(entry, pool)
        : [],
    [entry, reviewing, spelling, result, pool],
  );

  useEffect(() => {
    if (!active || complete || !entry || saving) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.ctrlKey || event.metaKey || event.altKey) return;
      const target = event.target as HTMLElement | null;
      const tag = target?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT" || target?.isContentEditable) return;
      if ((event.key === "r" || event.key === "R") && !playing) {
        event.preventDefault();
        listen(entry);
        return;
      }
      if (reviewing && !spelling && !result && choices.length > 0 && /^[1-4]$/.test(event.key)) {
        const picked = choices[Number(event.key) - 1];
        if (!picked) return;
        event.preventDefault();
        setAnswer(picked);
        if (instantChoice) void commit(picked);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  });
  const audioPreference = (
    <label className="word-audio-preference">
      <input
        {...{ switch: "" }}
        type="checkbox"
        role="switch"
        disabled={!ready}
        checked={automatic}
        onChange={(e) => changeAutomatic(e.currentTarget.checked)}
      />
      新词自动朗读
    </label>
  );

  return (
    <section ref={cardTop} className="workspace word-bank" aria-label="先补单词">
      {!active ? (
        <>
          <p className="eyebrow">词卡学习</p>
          <h2>先补单词，再读句子</h2>
          {ready && upcoming.total > 0 ? (
            <div className="word-mini-mission">
              <strong>这一小轮：{upcoming.description}</strong>
              <small>每轮最多5个，先听音看例句，隔天再独立检查。</small>
            </div>
          ) : (
            <p>
              每轮最多 5 个，到期先复习，新词先打基础。先学词义和例句，隔天再检查词义与拼写。
            </p>
          )}
          <div className="word-overview-stats">
            <span>
              已学习 <strong>{started}</strong> / {wordBankTotal}
            </span>
            <span>
              阶段复测通过 <strong>{consolidated}</strong>
            </span>
            <span>
              基础路径 <strong>{foundation.started}</strong> /{" "}
              {foundation.total}（通过 {foundation.consolidated}）
            </span>
          </div>
          {audioPreference}
          <button
            className="course-primary"
            disabled={!ready || saving || loadingShard}
            onClick={() => void start()}
          >
            {loadingShard ? "正在准备词卡…" : "开始词卡学习"}
          </button>
          <details className="word-scope-details">
            <summary>课程范围说明</summary>
            <p className="scope-note">
              当前课程：{wordBankScope}，共 {wordBankTotal}{" "}
              词。例句与用法持续完善，进度仅表示当前课程学习情况。
            </p>
          </details>
        </>
      ) : (
        <>
          {!complete && (
            <div className="word-session-bar">
              <button className="text-button" onClick={close}>
                返回今日学习
              </button>
              <div className="word-session-controls">
                <AudioSpeedToggle disabled={playing} />
                {audioPreference}
              </div>
            </div>
          )}
          {complete ? (
            flash ? (
              <div className="word-flash-recap" aria-label="30秒听音快检">
                {flash.done ? (
                  <>
                    <div className="flash-done-banner">
                      <span className="flash-done-icon" aria-hidden="true">
                        <StudyIcon name="trophy" size={24} />
                      </span>
                      <div>
                        <h1>
                          {flash.correctCount === flash.items.length
                            ? "全对！刚背的词真的记住了"
                            : `听音快检完成：对 ${flash.correctCount} / ${flash.items.length} 个`}
                        </h1>
                        <p>
                          听完立刻反应出来，记忆牢度翻倍！明天再独立复测就真正稳了。
                        </p>
                      </div>
                    </div>
                    <div className="grammar-result-actions">
                      <button
                        type="button"
                        className="secondary"
                        onClick={startFlashRecap}
                      >
                        再快检一遍
                      </button>
                      <button
                        type="button"
                        className="course-primary"
                        onClick={close}
                      >
                        今天先到这里
                      </button>
                    </div>
                  </>
                ) : (
                  (() => {
                    const currentWord = flash.items[flash.idx];
                    const flashChoices = shardMeaningChoices(currentWord, pool);
                    const isRight = flash.picked === currentWord.meaning;
                    return (
                      <>
                        <div className="flash-head-row">
                          <span className="quest-progress-pill">
                            30 秒听音快检 · {flash.idx + 1} / {flash.items.length}
                          </span>
                          {flash.combo >= 2 && (
                            <span className="combo-pill">连对 {flash.combo} 题</span>
                          )}
                        </div>
                        <div className="flash-audio-stage">
                          <button
                            type="button"
                            className={`course-listen-button word-listen-button${playing ? " is-playing" : ""}`}
                            onClick={() => playWordOnly(currentWord)}
                          >
                            <StudyIcon name="course" size={22} />
                            <span>{playing ? "正在播放发音…" : "听发音，选出对应中文"}</span>
                          </button>
                          <AudioSpeedToggle disabled={playing} />
                        </div>
                        <div className="flash-choices-grid">
                          {flashChoices.map((meaning) => {
                            const selected = flash.picked === meaning;
                            const correct = meaning === currentWord.meaning;
                            const stateClass =
                              flash.picked === null
                                ? ""
                                : correct
                                  ? " is-right"
                                  : selected
                                    ? " is-wrong"
                                    : "";
                            return (
                              <button
                                key={meaning}
                                type="button"
                                className={`flash-choice-btn${stateClass}`}
                                disabled={flash.picked !== null}
                                onClick={() => pickFlashChoice(meaning)}
                              >
                                {meaning}
                              </button>
                            );
                          })}
                        </div>
                        {flash.picked !== null && (
                          <div className="flash-feedback" role="status">
                            <strong>
                              {isRight ? "反应真快！答对了" : "记一下这个词："}
                            </strong>
                            <p>
                              <span lang="en"><strong>{currentWord.term}</strong></span> — {currentWord.meaning}
                            </p>
                            <button
                              type="button"
                              className="course-primary"
                              onClick={nextFlashItem}
                            >
                              {flash.idx + 1 >= flash.items.length ? "查看快检结果" : "下一个词 →"}
                            </button>
                          </div>
                        )}
                      </>
                    );
                  })()
                )}
              </div>
            ) : (
            <div className="word-round-summary">
              <p className="eyebrow">词卡 · 本轮完成 {feedback.cards.length} 个</p>
              <h1>这一轮完成了</h1>
              <p className="word-recognition">{feedback.recognition}</p>
              {round.learned > 0 && (
                <div className="flash-recap-invite">
                  <div>
                    <strong>趁热打铁：30 秒听音快检</strong>
                    <small>听刚背的 {queue.length} 个词发音选词义，立刻验证有没有记住！</small>
                  </div>
                  <button
                    type="button"
                    className="course-primary flash-start-btn"
                    onClick={startFlashRecap}
                  >
                    30 秒听音快检 →
                  </button>
                </div>
              )}
              <ul className="word-round-totals">
                <li>
                  <span>认读新词 </span>
                  <strong>{round.learned} 个</strong>
                </li>
                <li>
                  <span>复习独立答对 </span>
                  <strong>{round.independent} 个</strong>
                </li>
                <li>
                  <span>借助帮助完成 </span>
                  <strong>{round.assisted} 个</strong>
                </li>
                <li>
                  <span>还需巩固 </span>
                  <strong>{round.needsPractice} 个</strong>
                </li>
              </ul>
              <button className="course-primary word-round-finish" onClick={close}>
                今天先到这里
              </button>
              <p className="growth-receipt" aria-label="本轮词卡成长记录">
                本轮词卡累计已记{" "}
                <strong>
                  {wordGrowthPoints(
                    state,
                    feedback.cards.map((card) => card.wordId),
                    Date.now(),
                  )}
                </strong>{" "}
                成长点
              </p>
              <ul className="word-round-cards" aria-label="本轮具体成果">
                {feedback.cards.map((card) => (
                  <li key={card.eventId}>
                    <div>
                      <strong lang="en">{card.term}</strong>
                      <span>{card.meaning}</span>
                    </div>
                    <small data-outcome={card.outcome}>{card.label}</small>
                  </li>
                ))}
              </ul>
              <div className="word-next-preview">
                <strong>
                  {upcoming.total > 0 ? "下一轮预告" : "接下来可以休息了"}
                </strong>
                <p>
                  {upcoming.total > 0
                    ? upcoming.description
                    : "到期后再复习，已完成的记录会保留。"}
                </p>
              </div>
              {bankQueueIds(state, Date.now()).length > 0 && (
                <button
                  className="secondary"
                  disabled={saving || loadingShard}
                  onClick={() => void start()}
                >
                  {loadingShard ? "正在准备下一轮…" : "继续下一轮"}
                </button>
              )}
            </div>
            )
          ) : (
            <>
              <p className="lesson-position">
                词卡 · {index + 1} / {queue.length} · 本轮已完成{" "}
                {feedback.cards.length} / {queue.length}
              </p>
              <progress
                aria-label="本轮词卡进度"
                value={index + Number(Boolean(result))}
                max={queue.length}
              />
              {lastStep && !result && (
                <p className="word-saved-step" role="status">
                  ✓ 刚刚完成：<span lang="en">{lastStep.term}</span> ·{" "}
                  {lastStep.label}
                </p>
              )}
              <h1 className="word-term-heading">
                {reviewing && spelling
                  ? `写出“${entry.meaning}”的英语`
                  : entry.term}
              </h1>
              {!reviewing || help || result ? (
                <div className="lesson word-card-surface">
                  <div className="word-meaning-header">
                    <strong lang="en">{entry.term}</strong>
                    <span>{entry.meaning}</span>
                  </div>
                  <div className="word-audio-row">
                    <button
                      className={`course-listen-button word-listen-button${playing ? " is-playing" : ""}`}
                      onClick={() => listen()}
                    >
                      <svg
                        aria-hidden="true"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="1.7"
                      >
                        <path d="m4 9 5-4v14l-5-4H1V9Zm9-1a6 6 0 0 1 0 8m4-12a11 11 0 0 1 0 16" />
                      </svg>
                      {playing ? "正在朗读…" : "听词和例句"}
                    </button>
                    {playing && (
                      <button className="text-button" onClick={stopAudio}>
                        停止朗读
                      </button>
                    )}
                  </div>
                  {entry.usageNote && (
                    <p className="word-note">{entry.usageNote}</p>
                  )}
                  {entry.capitalizationNote && (
                    <p className="word-note">{entry.capitalizationNote}</p>
                  )}
                  {entry.acceptedSpellings.length > 1 && (
                    <p className="word-note">
                      也可写作：
                      <span lang="en">
                        {entry.acceptedSpellings
                          .filter((value) => value !== entry.term)
                          .join(" / ")}
                      </span>
                    </p>
                  )}
                  <div className="word-sentences">
                    {entry.sentences.map((sentence) => (
                      <div key={sentence.en} className="word-sentence-item">
                        <p lang="en">{sentence.en}</p>
                        <p>{sentence.zh}</p>
                        {sentence.chunks.length > 1 && (
                          <details>
                            <summary>分块看懂</summary>
                            {sentence.chunks.map((chunk) => (
                              <p key={chunk.en}>
                                {chunk.en} · {chunk.zh}
                              </p>
                            ))}
                          </details>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              ) : null}
              {reviewing && !result && (
                <form
                  className="word-review-form"
                  onSubmit={(e) => {
                    e.preventDefault();
                    if (!saving && answer.trim()) void commit();
                  }}
                >
                  <div className="word-review-header">
                    <p className="word-review-prompt">
                      {spelling
                        ? shardSpellingInstruction(entry)
                        : "选出这张词卡最恰当的词义。"}
                    </p>
                    {!spelling && (
                      <label className="instant-choice-toggle">
                        <input
                          type="checkbox"
                          checked={instantChoice}
                          onChange={(e) =>
                            changeInstantChoice(e.currentTarget.checked)
                          }
                        />
                        点选即提交
                      </label>
                    )}
                  </div>
                  {spelling && spellingContext && (
                    <div className="word-spelling-context">
                      <p lang="en">{spellingContext.en}</p>
                      <p>{spellingContext.zh}</p>
                      <small>{shardSpellingHint(entry)}</small>
                    </div>
                  )}
                  {spelling ? (
                    <label className="word-spelling-label">
                      英语拼写
                      <input
                        className="skill-input"
                        autoComplete="off"
                        autoCapitalize="off"
                        spellCheck={false}
                        value={answer}
                        onChange={(e) => setAnswer(e.target.value)}
                      />
                    </label>
                  ) : (
                    <fieldset className="word-choice-list">
                      <legend>词义检查</legend>
                      {choices.map((meaning) => (
                        <label
                          key={meaning}
                          className={answer === meaning ? "selected" : ""}
                        >
                          <input
                            type="radio"
                            name="word-meaning"
                            checked={answer === meaning}
                            onChange={() => {
                              setAnswer(meaning);
                              if (instantChoice) void commit(meaning);
                            }}
                          />
                          <span>{meaning}</span>
                        </label>
                      ))}
                    </fieldset>
                  )}
                  <button
                    type="button"
                    className="text-button"
                    onClick={() => setHelp(true)}
                  >
                    还不认识，先看帮助
                  </button>
                  <div className="sticky-action-bar">
                    <button
                      type="submit"
                      className="course-primary"
                      disabled={saving || !answer.trim()}
                    >
                      {saving ? "正在保存…" : "确认答案"}
                    </button>
                  </div>
                </form>
              )}
              {result ? (
                <div className="course-feedback" role="status">
                  <p>{result}</p>
                  <div className="sticky-action-bar">
                    <button
                      className="course-primary"
                      onClick={() => advance()}
                    >
                      {index + 1 === queue.length ? "完成这一轮" : "继续下一个"}
                    </button>
                  </div>
                </div>
              ) : (
                !reviewing && (
                  <div className="sticky-action-bar">
                    <button
                      className="course-primary"
                      disabled={saving}
                      onClick={() => void commit()}
                    >
                      {saving ? "正在保存…" : "读一遍，继续"}
                    </button>
                  </div>
                )
              )}
            </>
          )}
        </>
      )}
      {notice && <p role="status">{notice}</p>}
    </section>
  );
}
