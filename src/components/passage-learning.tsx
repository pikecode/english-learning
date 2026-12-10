"use client";
import { useEffect, useRef, useState } from "react";
import { claimLearningAudio, listenForOtherAudio } from "../modules/learning/audio-control";
import {
  readAudioSpeed,
  subscribeAudioSpeed,
  writeAudioSpeed,
} from "../modules/client/audio-player";
import { runWithOwnerLock } from "../modules/client/locked-storage";
import { newLearningId } from "../modules/learning/id";
import { localOwner } from "../modules/storage/identity";
import {
  writeLearningItem,
  removeLearningItem,
} from "../modules/storage/learning-store";
import { readWordBank, type WordBankState, wordBankKey } from "../modules/learning/word-bank-meta";
import { recommendPassage, linkedWordCount } from "../modules/learning/passage-recommendation";
import VocabularyReview from "./vocabulary-review";
import PassageSelector from "./passage-selector";
import PassageWordStage from "./passage-word-stage";
import PassageSentenceStage from "./passage-sentence-stage";
import { PassageCheckStage, PassageTransferStage } from "./passage-transfer-check";
import PassageGoalPanel from "./passage-goal-panel";
import {
  passages,
  newPassageProgress,
  readPassageStateStrict,
  applyPassageChange,
  appendPassageCheck,
  readPassageChecksStrict,
  type PassageChange,
  type PassageCheckEvent,
  type PassageState,
  readCursor,
  passageChecks,
  type PassageCursor,
} from "../modules/learning/passages";
import {
  readVocabularyProfileStrict,
  recordWordReview,
  recordWordLearning,
  wordLearningMode,
  nextUnfamiliarIndex,
  type VocabularyProfile,
  type WordStatus,
} from "../modules/learning/vocabulary-profile";
import { vocabularyForSentence } from "../modules/learning/sentence-support";

const key = "english-passages-v1";
const stages = ["听懂句子", "逐句跟读", "遮词回忆", "独立背诵", "换词表达"];

export default function PassageLearning({
  view,
  onActiveChange,
  entryRequest,
}: {
  view: "learn" | "progress";
  entryRequest?: number;
  onActiveChange: (active: boolean) => void;
}) {
  const [bank, setBank] = useState<WordBankState | null>(null);
  const [saved, setSaved] = useState<PassageState>({});
  const [progressError, setProgressError] = useState(false);
  const [saving, setSaving] = useState(false);
  const savingRef = useRef(false);
  const writeGeneration = useRef(0);
  const selectedRef = useRef<string | null>(null);
  const owner = useRef("guest");
  const pendingCheck = useRef<(PassageCheckEvent & { id: string }) | null>(null);
  const [reviewActive, setReviewActive] = useState(false);
  const [ready, setReady] = useState(false);
  const [selected, setSelected] = useState<string | null>(null);
  selectedRef.current = selected;
  const [stage, setStage] = useState(0);
  const [checkHistory, setCheckHistory] = useState<
    { passageId: string; at: string; firstCorrect: boolean }[]
  >([]);
  const [cursor, setCursor] = useState<PassageCursor | null>(null);
  const [wordIndex, setWordIndex] = useState(0);
  const [introducedWords, setIntroducedWords] = useState<string[]>([]);
  const [vocabularyError, setVocabularyError] = useState(false);
  const vocabularyAbort = useRef<AbortController | null>(null);
  const [vocabulary, setVocabulary] = useState<VocabularyProfile>({});
  const [wordMode, setWordMode] = useState<"recognise" | "learn" | "check">(
    "recognise",
  );
  const [wordFeedback, setWordFeedback] = useState("");
  const [help, setHelp] = useState(false);
  const [checkChoice, setCheckChoice] = useState<number | null>(null);
  const [checkResult, setCheckResult] = useState<boolean | null>(null);
  const [firstCheckCorrect, setFirstCheckCorrect] = useState<boolean | null>(
    null,
  );
  const player = useRef<HTMLAudioElement | null>(null);
  const playbackTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [sentenceIndex, setSentenceIndex] = useState(0);
  const [revealed, setRevealed] = useState(false);
  const [firstWord, setFirstWord] = useState(false);
  const [speaking, setSpeaking] = useState(false);
  const [listenedAwaitingSave, setListenedAwaitingSave] = useState(false);
  const [slow, setSlow] = useState(false);

  useEffect(() => {
    setSlow(readAudioSpeed() === 0.8);
    return subscribeAudioSpeed((speed) => setSlow(speed === 0.8));
  }, []);

  function changeSlow(nextSlow: boolean) {
    setSlow(nextSlow);
    writeAudioSpeed(nextSlow ? 0.8 : 1);
  }
  const [notice, setNotice] = useState("");
  const [answer, setAnswer] = useState("");
  const [answerResult, setAnswerResult] = useState<boolean | null>(null);
  const [microphonePending, setMicrophonePending] = useState(false);
  const microphoneRequest = useRef(0);
  const [recording, setRecording] = useState(false);
  const [recordingUrl, setRecordingUrl] = useState("");
  const recorder = useRef<MediaRecorder | null>(null);
  const stream = useRef<MediaStream | null>(null);
  const recordingTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const audioUrl = useRef("");
  const alive = useRef(true);
  const speechToken = useRef(0);

  useEffect(() => {
    alive.current = true;
    try {
      owner.current = localOwner();
      setSaved(readPassageStateStrict(localStorage.getItem(key)));
    } catch {
      setProgressError(true);
      setNotice("进度暂时无法读取，将在当前页面继续学习。");
    }
    try {
      setCursor(readCursor(localStorage.getItem("english-passage-cursor")));
    } catch {
      setNotice("学习断点暂时无法读取。");
    }
    try {
      setCheckHistory(
        readPassageChecksStrict(localStorage.getItem("english-passage-checks")),
      );
    } catch {
      setProgressError(true);
      setNotice("理解检查记录暂时无法读取，请先导出备份核对。");
    }
    try {
      setVocabulary(
        readVocabularyProfileStrict(
          localStorage.getItem("english-vocabulary-v1"),
        ),
      );
    } catch {
      setVocabularyError(true);
      setNotice("词汇记录暂时无法读取，原有数据未覆盖，请先导出备份核对。");
    }
    setReady(true);
    return () => {
      player.current?.pause();
      if (playbackTimer.current) clearTimeout(playbackTimer.current);
      microphoneRequest.current++;
      alive.current = false;
      vocabularyAbort.current?.abort();
      speechToken.current++;
      window.speechSynthesis?.cancel();
      if (recordingTimer.current) clearTimeout(recordingTimer.current);
      if (recorder.current?.state === "recording") recorder.current.stop();
      stream.current?.getTracks().forEach((t) => t.stop());
      if (audioUrl.current) URL.revokeObjectURL(audioUrl.current);
    };
  }, []);

  useEffect(() => {
    const refresh = () => {
      try {
        setBank(readWordBank(localStorage.getItem(wordBankKey)));
      } catch {
        setBank(null);
      }
    };
    refresh();
    window.addEventListener("english-learning-change", refresh);
    window.addEventListener("storage", refresh);
    return () => {
      window.removeEventListener("english-learning-change", refresh);
      window.removeEventListener("storage", refresh);
    };
  }, []);

  useEffect(() => {
    onActiveChange(selected !== null || reviewActive);
  }, [selected, reviewActive, onActiveChange]);

  useEffect(() => {
    if (selected) return;
    const refresh = () => {
      try {
        const next = readPassageStateStrict(localStorage.getItem(key));
        const checks = readPassageChecksStrict(
          localStorage.getItem("english-passage-checks"),
        );
        setSaved(next);
        setCheckHistory(checks);
        setProgressError(false);
      } catch {
        setProgressError(true);
      }
    };
    refresh();
    window.addEventListener("storage", refresh);
    window.addEventListener("english-learning-change", refresh);
    return () => {
      window.removeEventListener("storage", refresh);
      window.removeEventListener("english-learning-change", refresh);
    };
  }, [selected]);

  useEffect(() => {
    const refresh = () => {
      try {
        setVocabulary(
          readVocabularyProfileStrict(
            localStorage.getItem("english-vocabulary-v1"),
          ),
        );
        setVocabularyError(false);
      } catch {
        setVocabularyError(true);
      }
    };
    refresh();
    window.addEventListener("storage", refresh);
    window.addEventListener("english-learning-change", refresh);
    return () => {
      window.removeEventListener("storage", refresh);
      window.removeEventListener("english-learning-change", refresh);
    };
  }, []);

  const passage = passages.find((p) => p.id === selected);
  const progress = passage ? (saved[passage.id] ?? newPassageProgress()) : null;
  const sentence = passage?.sentences[sentenceIndex];

  async function update(
    change: PassageChange,
    event?: PassageCheckEvent & { id: string },
  ) {
    if (!passage || savingRef.current) return false;
    const passageId = passage.id;
    const expectedOwner = owner.current;
    const generation = writeGeneration.current;
    savingRef.current = true;
    setSaving(true);
    try {
      const write = () => {
        if (
          !alive.current ||
          selectedRef.current !== passageId ||
          generation !== writeGeneration.current ||
          localOwner() !== expectedOwner
        )
          throw new Error("学习页面或账号已变化，本次未保存，请重新进入课程。");
        const next = applyPassageChange(
          localStorage.getItem(key),
          passageId,
          change,
          new Date().toISOString(),
        );
        const historyKey = "english-passage-checks";
        const oldHistory = localStorage.getItem(historyKey);
        readPassageChecksStrict(oldHistory);
        const checks = event ? appendPassageCheck(oldHistory, event) : null;
        if (checks) localStorage.setItem(historyKey, JSON.stringify(checks));
        try {
          writeLearningItem(key, JSON.stringify({ version: 1, progress: next }));
        } catch (error) {
          if (checks) {
            try {
              if (oldHistory === null) localStorage.removeItem(historyKey);
              else localStorage.setItem(historyKey, oldHistory);
            } catch {
              throw new Error("部分检查记录未能还原，请先导出备份核对。");
            }
          }
          throw error;
        }
        return { next, checks };
      };
      const result = await runWithOwnerLock(
        `english-passages:${expectedOwner}`,
        write,
      );
      if (
        !alive.current ||
        selectedRef.current !== passageId ||
        generation !== writeGeneration.current ||
        localOwner() !== expectedOwner
      )
        return false;
      setSaved(result.next);
      if (result.checks) setCheckHistory(result.checks);
      setProgressError(false);
      setNotice("");
      return true;
    } catch (error) {
      if (
        error instanceof Error &&
        /记录.*(格式|识别|冲突|还原)/.test(error.message)
      )
        setProgressError(true);
      if (alive.current)
        setNotice(
          error instanceof Error && !(error instanceof DOMException)
            ? error.message
            : "本次进度尚未保存，请重试；仍停留在当前步骤。",
        );
      return false;
    } finally {
      savingRef.current = false;
      if (alive.current) setSaving(false);
    }
  }

  useEffect(() => listenForOtherAudio("passage", stopPlayback), []);

  function stopPlayback() {
    player.current?.pause();
    if (playbackTimer.current) clearTimeout(playbackTimer.current);
    speechToken.current++;
    window.speechSynthesis?.cancel();
    setSpeaking(false);
  }

  function speakDevice(texts: string[], onComplete?: () => void) {
    claimLearningAudio("passage");
    if (!("speechSynthesis" in window)) {
      setSpeaking(false);
      setNotice("当前浏览器无法朗读，可阅读中文和英文继续学习。");
      return;
    }
    stopPlayback();
    const token = speechToken.current;
    setSpeaking(true);
    setNotice("");
    const play = (index: number) => {
      if (token !== speechToken.current || !alive.current) return;
      if (index === texts.length) {
        setSpeaking(false);
        onComplete?.();
        return;
      }
      const utterance = new SpeechSynthesisUtterance(texts[index]);
      utterance.lang = "en-GB";
      utterance.rate = slow ? 0.7 : 0.9;
      const voice =
        window.speechSynthesis.getVoices().find((v) => v.lang === "en-GB") ??
        window.speechSynthesis.getVoices().find((v) => v.lang.startsWith("en"));
      if (voice) utterance.voice = voice;
      utterance.onend = () => {
        if (playbackTimer.current) clearTimeout(playbackTimer.current);
        play(index + 1);
      };
      playbackTimer.current = setTimeout(() => {
        if (token === speechToken.current) {
          stopPlayback();
          setNotice("朗读等待过久，可重听或看句子继续。");
        }
      }, 20000);
      utterance.onerror = () => {
        if (token === speechToken.current) {
          setSpeaking(false);
          setNotice("朗读未能完成，请重试或检查设备语音设置。");
        }
      };
      window.speechSynthesis.speak(utterance);
    };
    play(0);
  }

  function speak(texts: string[], onComplete?: () => void) {
    claimLearningAudio("passage");
    const text = texts[0];
    const sentenceNumber =
      passage?.sentences.findIndex((item) => item.en === text) ?? -1;
    const wordNumber =
      passage?.words.findIndex(
        (item) => item.word.toLowerCase() === text.toLowerCase(),
      ) ?? -1;
    const file =
      sentenceNumber >= 0
        ? `sentence-${sentenceNumber}`
        : wordNumber >= 0
          ? `word-${wordNumber}`
          : null;
    if (!file || !passage || texts.length !== 1) {
      speakDevice(texts, onComplete);
      return;
    }
    stopPlayback();
    setSpeaking(true);
    const token = speechToken.current;
    const audio = new Audio(`/audio/${passage.id}/${file}.m4a`);
    audio.playbackRate = slow ? 0.75 : 1;
    player.current = audio;
    const fallback = () => {
      if (token !== speechToken.current || !alive.current) return;
      if (playbackTimer.current) clearTimeout(playbackTimer.current);
      audio.pause();
      setNotice("课程音频播放失败，正在尝试设备朗读，也可稍后重听。");
      speakDevice(texts, onComplete);
    };
    audio.onended = () => {
      if (token === speechToken.current && alive.current) {
        if (playbackTimer.current) clearTimeout(playbackTimer.current);
        setSpeaking(false);
        onComplete?.();
      }
    };
    audio.onerror = () => {
      audio.onerror = null;
      fallback();
    };
    playbackTimer.current = setTimeout(fallback, 20000);
    void audio.play().catch(() => {
      audio.onerror = null;
      fallback();
    });
  }

  useEffect(() => {
    if (!selected || !ready || checkResult === true) return;
    const value = {
      passageId: selected,
      sentenceIndex,
      stage,
      revealed,
      firstWord,
      wordIndex,
      introducedWords,
      firstCheckCorrect,
    };
    setCursor(value);
    try {
      writeLearningItem("english-passage-cursor", JSON.stringify(value));
    } catch {
      setNotice("断点保存失败，当前页面仍可继续学习。");
    }
  }, [
    selected,
    sentenceIndex,
    stage,
    revealed,
    firstWord,
    wordIndex,
    introducedWords,
    firstCheckCorrect,
    ready,
    checkResult,
  ]);

  function begin(id: string) {
    resetView();
    setHelp(false);
    setCheckChoice(null);
    setCheckResult(null);
    setFirstCheckCorrect(null);
    setSelected(id);
    setWordIndex(0);
    setWordFeedback("");
    window.scrollTo({ top: 0 });
    if (cursor?.passageId === id) {
      setIntroducedWords(cursor.introducedWords ?? []);
      setFirstCheckCorrect(cursor.firstCheckCorrect ?? null);
      setStage(cursor.stage);
      setSentenceIndex(cursor.sentenceIndex);
      setWordIndex(cursor.wordIndex ?? 0);
      setWordMode(
        wordLearningMode(
          vocabularyForSentence(
            passages.find((item) => item.id === id)!.sentences[
              cursor.sentenceIndex
            ].en,
          )[cursor.wordIndex ?? 0]?.word ?? "",
          vocabulary,
        ),
      );
      setRevealed(cursor.revealed);
      setFirstWord(cursor.firstWord);
    } else {
      setIntroducedWords([]);
      const words = vocabularyForSentence(
        passages.find((item) => item.id === id)!.sentences[0].en,
      );
      const firstIndex = nextUnfamiliarIndex(words, vocabulary);
      setWordMode(
        wordLearningMode(
          words[Math.max(0, firstIndex)]?.word ?? "",
          vocabulary,
        ),
      );
      setWordIndex(Math.max(0, firstIndex));
      setStage(firstIndex === -1 ? 0 : -1);
      setSentenceIndex(0);
    }
  }

  const sentenceWords = sentence ? vocabularyForSentence(sentence.en) : [];
  const currentWord = sentenceWords[wordIndex];

  async function saveVocabulary(
    change: (profile: VocabularyProfile) => VocabularyProfile,
  ): Promise<boolean> {
    if (savingRef.current) return false;
    const expectedOwner = owner.current;
    const generation = writeGeneration.current;
    const expectedSelected = selectedRef.current;
    const controller = new AbortController();
    vocabularyAbort.current = controller;
    setNotice("");
    const timeout = setTimeout(() => controller.abort(), 5000);
    savingRef.current = true;
    setSaving(true);
    const active = () =>
      alive.current &&
      generation === writeGeneration.current &&
      selectedRef.current === expectedSelected &&
      localOwner() === expectedOwner;
    try {
      const write = () => {
        if (!active())
          throw new Error("学习页面或账号已变化，本次词汇记录未保存。");
        const latest = readVocabularyProfileStrict(
          localStorage.getItem("english-vocabulary-v1"),
        );
        const next = change(latest);
        readVocabularyProfileStrict(JSON.stringify(next));
        writeLearningItem("english-vocabulary-v1", JSON.stringify(next));
        return next;
      };
      const next = await runWithOwnerLock(
        `english-vocabulary:${expectedOwner}`,
        write,
        { controller },
      );
      if (!active()) return false;
      setVocabulary(next);
      setVocabularyError(false);
      setNotice("");
      return true;
    } catch (error) {
      if (alive.current && generation === writeGeneration.current) {
        if (error instanceof Error && /词汇.*(格式|冲突)/.test(error.message))
          setVocabularyError(true);
        setNotice("本次词汇记录尚未保存，请重试；仍停留在当前词。");
      }
      return false;
    } finally {
      clearTimeout(timeout);
      if (vocabularyAbort.current === controller) vocabularyAbort.current = null;
      savingRef.current = false;
      if (alive.current) setSaving(false);
    }
  }

  function saveWord(status: WordStatus) {
    if (!currentWord) return Promise.resolve(false);
    const word = currentWord.word.toLowerCase();
    const at = new Date().toISOString();
    return saveVocabulary((latest) =>
      recordWordLearning(latest, word, status, at),
    );
  }

  function markIntroduced() {
    if (!currentWord) return;
    const word = currentWord.word.toLowerCase();
    setIntroducedWords((previous) =>
      previous.includes(word) ? previous : [...previous, word],
    );
  }

  function nextWord() {
    stopPlayback();
    setWordFeedback("");
    const nextIndex = nextUnfamiliarIndex(
      sentenceWords,
      vocabulary,
      wordIndex + 1,
      Date.now(),
      introducedWords,
    );
    if (nextIndex !== -1) {
      setWordIndex(nextIndex);
      setWordMode(wordLearningMode(sentenceWords[nextIndex].word, vocabulary));
    } else {
      setWordIndex(0);
      setStage(0);
    }
  }

  function clearRecording() {
    microphoneRequest.current++;
    setMicrophonePending(false);
    if (recordingTimer.current) clearTimeout(recordingTimer.current);
    if (recorder.current?.state === "recording") {
      recorder.current.onstop = null;
      recorder.current.stop();
    }
    stream.current?.getTracks().forEach((t) => t.stop());
    stream.current = null;
    if (audioUrl.current) URL.revokeObjectURL(audioUrl.current);
    audioUrl.current = "";
    setRecordingUrl("");
    setRecording(false);
  }

  function resetView() {
    pendingCheck.current = null;
    writeGeneration.current++;
    vocabularyAbort.current?.abort();
    stopPlayback();
    clearRecording();
    setRevealed(false);
    setFirstWord(false);
    setAnswer("");
    setAnswerResult(null);
    setHelp(false);
    setNotice("");
    setListenedAwaitingSave(false);
  }

  async function record() {
    if (
      !navigator.mediaDevices?.getUserMedia ||
      typeof MediaRecorder === "undefined"
    ) {
      setNotice(
        "当前浏览器无法录音，请使用支持麦克风的浏览器，也可以直接开口跟读。",
      );
      return;
    }
    stopPlayback();
    clearRecording();
    setNotice("");
    setMicrophonePending(true);
    const request = microphoneRequest.current;
    try {
      const media = await navigator.mediaDevices.getUserMedia({ audio: true });
      if (!alive.current || request !== microphoneRequest.current) {
        media.getTracks().forEach((t) => t.stop());
        return;
      }
      setMicrophonePending(false);
      stream.current = media;
      const device = new MediaRecorder(media);
      recorder.current = device;
      const chunks: BlobPart[] = [];
      device.ondataavailable = (event) => {
        if (event.data.size) chunks.push(event.data);
      };
      device.onstop = () => {
        media.getTracks().forEach((t) => t.stop());
        if (recordingTimer.current) clearTimeout(recordingTimer.current);
        if (!alive.current) return;
        const blob = new Blob(chunks, { type: device.mimeType });
        if (blob.size) {
          audioUrl.current = URL.createObjectURL(blob);
          setRecordingUrl(audioUrl.current);
        } else setNotice("没有录到声音，请检查麦克风后重试。");
        setRecording(false);
      };
      device.onerror = () => {
        media.getTracks().forEach((t) => t.stop());
        setRecording(false);
        setNotice("录音发生错误，请重试。");
      };
      device.start();
      setRecording(true);
      recordingTimer.current = setTimeout(() => {
        if (device.state === "recording") device.stop();
      }, 60000);
    } catch {
      if (request !== microphoneRequest.current || !alive.current) return;
      setMicrophonePending(false);
      stream.current?.getTracks().forEach((t) => t.stop());
      setRecording(false);
      setNotice("麦克风无法使用，请检查浏览器权限，或直接开口练习。");
    }
  }

  useEffect(() => {
    if (!passage || stage !== 0) return;
    speak([passage.sentences[sentenceIndex].en], async () => {
      setListenedAwaitingSave(true);
      if (await update({ listened: [sentenceIndex] })) setStage(1);
    });
    return () => {
      player.current?.pause();
      if (playbackTimer.current) clearTimeout(playbackTimer.current);
      speechToken.current++;
      window.speechSynthesis?.cancel();
    };
  }, [selected, sentenceIndex, stage]);

  async function advance() {
    if (!passage || !progress || savingRef.current) return;
    if (stage === 0 && listenedAwaitingSave)
      if (!(await update({ listened: [sentenceIndex] }))) return;
    if (stage === 1) if (!(await update({ followed: [sentenceIndex] }))) return;
    if (stage === 3) {
      if (
        !(await update({
          recalled: {
            [sentenceIndex]: revealed || firstWord ? "hinted" : "independent",
          },
          dueAt: new Date(Date.now() + 86400000).toISOString(),
        }))
      )
        return;
    }
    resetView();
    if (stage < 3) setStage(stage + 1);
    else if (sentenceIndex < passage.sentences.length - 1) {
      const nextWords = vocabularyForSentence(
        passage.sentences[sentenceIndex + 1].en,
      );
      const nextIndex = nextUnfamiliarIndex(
        nextWords,
        vocabulary,
        0,
        Date.now(),
        introducedWords,
      );
      setSentenceIndex(sentenceIndex + 1);
      setWordIndex(Math.max(0, nextIndex));
      setWordMode(
        wordLearningMode(
          nextWords[Math.max(0, nextIndex)]?.word ?? "",
          vocabulary,
        ),
      );
      setStage(nextIndex === -1 ? 0 : -1);
    } else setStage(4);
  }

  const recommendation = recommendPassage(
    saved,
    vocabulary,
    cursor?.passageId,
    bank,
    Date.now(),
  );
  const consumedEntry = useRef(0);
  useEffect(() => {
    if (
      !entryRequest ||
      entryRequest === consumedEntry.current ||
      !ready ||
      progressError ||
      vocabularyError
    )
      return;
    if (localOwner() !== owner.current) return;
    consumedEntry.current = entryRequest;
    begin(recommendation.id);
  }, [entryRequest, ready, progressError, vocabularyError]);

  const linkedWords = linkedWordCount(recommendation.id, bank);
  const check = passage
    ? passageChecks[passage.id as keyof typeof passageChecks]
    : null;

  return (
    <section
      className={`passage-section ${passage ? "course-active" : ""}`}
      aria-label="场景短文学习"
    >
      {progressError && (
        <p role="alert" className="feedback">
          短文进度暂时无法读取，原有数据未覆盖。可继续看读；保存前需先导出备份核对。
        </p>
      )}
      {vocabularyError && (
        <p role="alert" className="feedback">
          词汇记录暂时无法读取，原有数据未覆盖。请先导出备份核对；修复后可继续保存。
        </p>
      )}
      {saving && <p role="status">正在保存这一步…</p>}
      {ready && !passage && (
        <VocabularyReview
          profile={vocabulary}
          saving={saving}
          unavailable={vocabularyError}
          onReview={(word, review) =>
            saveVocabulary((latest) => {
              if (!latest[word])
                throw new Error("词汇记录已变化，请重新进入复习。");
              return recordWordReview(latest, word, review);
            })
          }
          onActiveChange={(active) => {
            writeGeneration.current++;
            vocabularyAbort.current?.abort();
            setReviewActive(active);
          }}
          view={view}
        />
      )}
      <div hidden={reviewActive}>
        {!passage ? (
          <PassageSelector
            view={view}
            ready={ready}
            recommendation={recommendation}
            linkedWords={linkedWords}
            vocabulary={vocabulary}
            saved={saved}
            cursorPresent={Boolean(cursor)}
            checkHistory={checkHistory}
            onBegin={begin}
          />
        ) : (
          <div className="passage-workspace">
            <button
              className="text-button course-back"
              disabled={recording}
              onClick={() => {
                resetView();
                setSelected(null);
              }}
            >
              结束本次学习
            </button>
            <h3>{passage.title}</h3>
            <ol className="passage-stepper" aria-label="短文学习步骤">
              {[
                { label: "1 认词", step: 0 },
                { label: "2 听读", step: 1 },
                { label: "3 换词", step: 2 },
                { label: "4 理解", step: 3 },
              ].map((item) => {
                const currentStep =
                  stage === -1 ? 0 : stage < 4 ? 1 : stage === 4 ? 2 : 3;
                return (
                  <li
                    key={item.label}
                    className={
                      item.step < currentStep
                        ? "is-done"
                        : item.step === currentStep
                          ? "is-current"
                          : ""
                    }
                    aria-current={item.step === currentStep ? "step" : undefined}
                  >
                    {item.label}
                  </li>
                );
              })}
            </ol>
            <p className="eyebrow">
              {stage === -1
                ? "先补齐这一句的词"
                : stage === 5
                  ? "独立理解检查"
                  : stage < 4
                    ? `第 ${sentenceIndex + 1} / ${passage.sentences.length} 句 · ${stages[stage]}`
                    : "最后一步 · 换词表达"}
            </p>
            <progress
              aria-label="本篇学习进度"
              value={
                stage < 4
                  ? Math.max(0, sentenceIndex * 4 + stage)
                  : passage.sentences.length * 4
              }
              max={passage.sentences.length * 4 + 1}
            />
            {stage === -1 ? (
              <PassageWordStage
                sentenceIndex={sentenceIndex}
                wordIndex={wordIndex}
                totalWords={sentenceWords.length}
                currentWord={currentWord}
                wordMode={wordMode}
                wordFeedback={wordFeedback}
                vocabulary={vocabulary}
                saving={saving}
                onSaveWord={saveWord}
                onSaveVocabulary={saveVocabulary}
                onSetWordMode={setWordMode}
                onSetWordFeedback={setWordFeedback}
                onMarkIntroduced={markIntroduced}
                onNextWord={nextWord}
                onSpeak={speak}
              />
            ) : stage === 5 ? (
              <PassageCheckStage
                check={check}
                saving={saving}
                checkChoice={checkChoice}
                checkResult={checkResult}
                onSelectChoice={setCheckChoice}
                onSubmitCheck={async () => {
                  if (savingRef.current) return;
                  const correct = checkChoice === check?.answer;
                  if (firstCheckCorrect === null) setFirstCheckCorrect(correct);
                  if (!correct) {
                    setCheckResult(false);
                    return;
                  }
                  pendingCheck.current ??= {
                    id: newLearningId(),
                    passageId: passage.id,
                    at: new Date().toISOString(),
                    firstCorrect: firstCheckCorrect ?? correct,
                  };
                  if (
                    !(await update(
                      { dueAt: new Date(Date.now() + 86400000).toISOString() },
                      pendingCheck.current,
                    ))
                  )
                    return;
                  setCheckResult(true);
                  try {
                    removeLearningItem("english-passage-cursor");
                    setCursor(null);
                  } catch {
                    setNotice(
                      "学习记录已保存，断点清理失败；可正常结束本次学习。",
                    );
                  }
                }}
                onFinish={() => {
                  resetView();
                  setSelected(null);
                }}
              />
            ) : stage < 4 ? (
              <PassageSentenceStage
                passage={passage}
                progress={progress}
                sentenceIndex={sentenceIndex}
                stage={stage}
                revealed={revealed}
                firstWord={firstWord}
                help={help}
                speaking={speaking}
                slow={slow}
                saving={saving}
                recording={recording}
                microphonePending={microphonePending}
                recordingUrl={recordingUrl}
                onAdvance={() => void advance()}
                onSkipToRecite={() => {
                  resetView();
                  setStage(3);
                }}
                onNeedHelp={() => {
                  setHelp(true);
                  setRevealed(true);
                  changeSlow(true);
                  stopPlayback();
                }}
                onSpeak={speak}
                onStopPlayback={stopPlayback}
                onToggleSlow={changeSlow}
                onReveal={() => setRevealed(true)}
                onFirstWord={() => setFirstWord(true)}
                onToggleRecord={() =>
                  microphonePending
                    ? clearRecording()
                    : recording
                      ? recorder.current?.stop()
                      : void record()
                }
              />
            ) : (
              <PassageTransferStage
                passage={passage}
                progress={progress}
                help={help}
                saving={saving}
                answer={answer}
                answerResult={answerResult}
                onRequestHelp={async () => {
                  if (await update({ transferHelpUsed: true })) setHelp(true);
                }}
                onChangeAnswer={(value) => {
                  setAnswer(value);
                  setAnswerResult(null);
                }}
                onSubmitAnswer={async (correct) => {
                  if (savingRef.current) return;
                  if (!correct) {
                    setAnswerResult(false);
                    return;
                  }
                  if (
                    await update({
                      transfer: true,
                      transferHelpUsed:
                        progress?.transferHelpUsed === true
                          ? true
                          : progress?.transfer
                            ? progress.transferHelpUsed
                            : false,
                      dueAt: new Date(Date.now() + 86400000).toISOString(),
                    })
                  )
                    setAnswerResult(true);
                }}
                onProceedCheck={() => {
                  resetView();
                  setStage(5);
                }}
                onReplay={() => {
                  resetView();
                  setStage(0);
                }}
              />
            )}
          </div>
        )}
        <PassageGoalPanel
          passage={passage}
          view={view}
          progressError={progressError}
          saved={saved}
          checkHistory={checkHistory}
          vocabulary={vocabulary}
        />
      </div>
      {notice && (
        <p className="notice" role="status">
          {notice}
        </p>
      )}
      <p className="scope-note" hidden={Boolean(passage)}>
        {passages.length} 篇基础样例 · 学习进度保存在当前浏览器
      </p>
    </section>
  );
}
