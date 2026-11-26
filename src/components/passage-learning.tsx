"use client";
import { claimLearningAudio, listenForOtherAudio } from "../modules/learning/audio-control";
import { newLearningId } from "../modules/learning/id";
import { localOwner } from "../modules/storage/identity";
import {
  writeLearningItem,
  removeLearningItem,
} from "../modules/storage/learning-store";
import { readWordBank, type WordBankState, wordBankKey } from "../modules/learning/word-bank";
import { recommendPassage, linkedWordCount } from "../modules/learning/passage-recommendation";
import { useEffect, useRef, useState } from "react";
import { matchesEnglishAnswer } from "../modules/learning/answers";
import VocabularyReview from "./vocabulary-review";
import {
  passages,
  newPassageProgress,
  readPassageStateStrict,
  applyPassageChange,
  appendPassageCheck,
  readPassageChecksStrict,
  type PassageChange,
  type PassageCheckEvent,
  maskTargets,
  type PassageState,
  readCursor,
  passageChecks,
  type PassageCursor,
} from "../modules/learning/passages";
import {
  readVocabularyProfileStrict,
  recordWordReview,
  unknownWordCount,
  recordWordLearning,
  recordWordExposure,
  wordLearningMode,
  meaningChoices,
  nextUnfamiliarIndex,
  type VocabularyProfile,
  type WordStatus,
} from "../modules/learning/vocabulary-profile";
import {
  sentenceChunks,
  vocabularyForSentence,
} from "../modules/learning/sentence-support";
const key = "english-passages-v1";
const stages = ["听懂句子", "逐句跟读", "遮词回忆", "独立背诵", "换词表达"];
export default function PassageLearning({
  view,
  onActiveChange, entryRequest,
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
    try { setCursor(readCursor(localStorage.getItem("english-passage-cursor"))); } catch { setNotice("学习断点暂时无法读取。"); }
    try { setCheckHistory(readPassageChecksStrict(localStorage.getItem("english-passage-checks"))); }
    catch { setProgressError(true); setNotice("理解检查记录暂时无法读取，请先导出备份核对。"); }
    try {
      setVocabulary(
        readVocabularyProfileStrict(localStorage.getItem("english-vocabulary-v1")),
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
    const refresh = () => { try { setBank(readWordBank(localStorage.getItem(wordBankKey))); } catch { setBank(null); } };
    refresh();
    window.addEventListener("english-learning-change", refresh);
    window.addEventListener("storage", refresh);
    return () => { window.removeEventListener("english-learning-change", refresh); window.removeEventListener("storage", refresh); };
  }, []);
  useEffect(() => {
    onActiveChange(selected !== null || reviewActive);
  }, [selected, reviewActive, onActiveChange]);
  useEffect(() => {
    if (selected) return;
    const refresh = () => {
      try {
        const next = readPassageStateStrict(localStorage.getItem(key));
        const checks = readPassageChecksStrict(localStorage.getItem("english-passage-checks"));
        setSaved(next);
        setCheckHistory(checks);
        setProgressError(false);
      } catch { setProgressError(true); }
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
      try { setVocabulary(readVocabularyProfileStrict(localStorage.getItem("english-vocabulary-v1"))); setVocabularyError(false); }
      catch { setVocabularyError(true); }
    };
    refresh();
    window.addEventListener("storage", refresh);
    window.addEventListener("english-learning-change", refresh);
    return () => { window.removeEventListener("storage", refresh); window.removeEventListener("english-learning-change", refresh); };
  }, []);
  const passage = passages.find((p) => p.id === selected);
  const progress = passage ? (saved[passage.id] ?? newPassageProgress()) : null;
  const sentence = passage?.sentences[sentenceIndex];
  async function update(change: PassageChange, event?: PassageCheckEvent & { id: string }) {
    if (!passage || savingRef.current) return false;
    const passageId = passage.id, expectedOwner = owner.current, generation = writeGeneration.current;
    savingRef.current = true;
    setSaving(true);
    try {
      const write = () => {
        if (!alive.current || selectedRef.current !== passageId || generation !== writeGeneration.current || localOwner() !== expectedOwner)
          throw new Error("学习页面或账号已变化，本次未保存，请重新进入课程。");
        const next = applyPassageChange(localStorage.getItem(key), passageId, change, new Date().toISOString());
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
            } catch { throw new Error("部分检查记录未能还原，请先导出备份核对。"); }
          }
          throw error;
        }
        return { next, checks };
      };
      const result = navigator.locks
        ? await navigator.locks.request(`english-passages:${expectedOwner}`, { signal: AbortSignal.timeout(5000) }, write)
        : write();
      if (!alive.current || selectedRef.current !== passageId || generation !== writeGeneration.current || localOwner() !== expectedOwner) return false;
      setSaved(result.next);
      if (result.checks) setCheckHistory(result.checks);
      setProgressError(false);
      setNotice("");
      return true;
    } catch (error) {
      if (error instanceof Error && /记录.*(格式|识别|冲突|还原)/.test(error.message)) setProgressError(true);
      if (alive.current) setNotice(error instanceof Error && !(error instanceof DOMException)
        ? error.message : "本次进度尚未保存，请重试；仍停留在当前步骤。");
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
  async function saveVocabulary(change: (profile: VocabularyProfile) => VocabularyProfile): Promise<boolean> {
    if (savingRef.current) return false;
    const expectedOwner = owner.current, generation = writeGeneration.current, expectedSelected = selectedRef.current;
    const controller = new AbortController();
    vocabularyAbort.current = controller;
    setNotice("");
    const timeout = setTimeout(() => controller.abort(), 5000);
    savingRef.current = true;
    setSaving(true);
    const active = () => alive.current && generation === writeGeneration.current && selectedRef.current === expectedSelected && localOwner() === expectedOwner;
    try {
      const write = () => {
        if (!active()) throw new Error("学习页面或账号已变化，本次词汇记录未保存。");
        const latest = readVocabularyProfileStrict(localStorage.getItem("english-vocabulary-v1"));
        const next = change(latest);
        readVocabularyProfileStrict(JSON.stringify(next));
        writeLearningItem("english-vocabulary-v1", JSON.stringify(next));
        return next;
      };
      const next = navigator.locks ? await navigator.locks.request(`english-vocabulary:${expectedOwner}`, { signal: controller.signal }, write) : write();
      if (!active()) return false;
      setVocabulary(next); setVocabularyError(false); setNotice("");
      return true;
    } catch (error) {
      if (alive.current && generation === writeGeneration.current) {
        if (error instanceof Error && /词汇.*(格式|冲突)/.test(error.message)) setVocabularyError(true);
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
    const word = currentWord.word.toLowerCase(), at = new Date().toISOString();
    return saveVocabulary(latest => recordWordLearning(latest, word, status, at));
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
      if (!await update({ listened: [sentenceIndex] })) return;
    if (stage === 1)
      if (!await update({ followed: [sentenceIndex] })) return;
    if (stage === 3) {
      if (!await update({
        recalled: {
          [sentenceIndex]: revealed || firstWord ? "hinted" : "independent",
        },
        dueAt: new Date(Date.now() + 86400000).toISOString(),
      })) return;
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
  const recommendation = recommendPassage(saved, vocabulary, cursor?.passageId, bank, Date.now());
  const consumedEntry = useRef(0);
  useEffect(() => {
    if (!entryRequest || entryRequest === consumedEntry.current || !ready || progressError || vocabularyError) return;
    if (localOwner() !== owner.current) return;
    consumedEntry.current = entryRequest;
    begin(recommendation.id);
  }, [entryRequest, ready, progressError, vocabularyError]);
  const linkedWords = linkedWordCount(recommendation.id, bank);
  const check = passage
    ? passageChecks[passage.id as keyof typeof passageChecks]
    : null;
  const goalPassages = passage ? [passage] : passages;
  const goalItems = goalPassages.map((item) => {
    const record = saved[item.id];
    const independent = item.sentences.filter(
      (_, i) => record?.recalled[i] === "independent",
    ).length;
    const checked = checkHistory.some(
      (event) => event.passageId === item.id && event.firstCorrect,
    );
    const steps = [
      {
        name: "完整听读",
        done: item.sentences.every((_, i) => record?.listened.includes(i)),
      },
      {
        name: "逐句跟读",
        done: item.sentences.every((_, i) => record?.followed.includes(i)),
      },
      { name: "自评独立背诵", done: independent === item.sentences.length },
      { name: "完成换词", done: Boolean(record?.transfer) },
      { name: "新句理解首答正确", done: checked },
    ];
    return {
      passage: item,
      independent,
      steps,
      next: steps.find((step) => !step.done)?.name,
    };
  });
  const goalDone = goalItems.reduce(
    (sum, item) => sum + item.steps.filter((step) => step.done).length,
    0,
  );
  const goalTotal = goalItems.length * 5;
  const completed = passages.filter((p) => saved[p.id]?.transfer).length;
  return (
    <section
      className={`passage-section ${passage ? "course-active" : ""}`}
      aria-label="场景短文学习"
    >
      {progressError && <p role="alert" className="feedback">短文进度暂时无法读取，原有数据未覆盖。可继续看读；保存前需先导出备份核对。</p>}
      {vocabularyError && <p role="alert" className="feedback">词汇记录暂时无法读取，原有数据未覆盖。请先导出备份核对；修复后可继续保存。</p>}
      {saving && <p role="status">正在保存这一步…</p>}
      {ready && !passage && (
        <VocabularyReview
          profile={vocabulary}
          saving={saving}
          unavailable={vocabularyError}
          onReview={(word, review) => saveVocabulary(latest => { if (!latest[word]) throw new Error("词汇记录已变化，请重新进入复习。"); return recordWordReview(latest, word, review); })}
          onActiveChange={active => { writeGeneration.current++; vocabularyAbort.current?.abort(); setReviewActive(active); }}
          view={view}
        />
      )}
      <div hidden={reviewActive}>
        {!passage ? (
          <div hidden={view !== "learn"}>
            <div className="today">
              <p className="eyebrow">今天的小目标 · 约 5 分钟</p>
              <h3>{recommendation.title}</h3>
              <p>{recommendation.goal}</p>
              {linkedWords > 0 && <p className="scope-note">这篇会用到 {linkedWords} 个你学过的词卡目标词，在句子里再读一遍。</p>}
              <div className="course-meta">
                <span>{recommendation.sentences.length} 个短句</span>
                <span>{recommendation.words.length} 个目标词</span>
                <span>
                  待确认{" "}
                  {unknownWordCount(
                    recommendation.sentences.map((s) => s.en).join(" "),
                    vocabulary,
                  )}{" "}
                  个词
                </span>
              </div>
              <div className="course-preview" aria-label="课程内容预览">
                <p lang="en">{recommendation.sentences[0].en}</p>
                <span>{recommendation.sentences[0].zh}</span>
                <div>
                  {recommendation.words.map((word) => (
                    <span key={word.word} lang="en">
                      {word.word}
                    </span>
                  ))}
                </div>
              </div>
              <button
                disabled={!ready}
                onClick={() => begin(recommendation.id)}
              >
                {cursor
                  ? "接着上次学"
                  : saved[recommendation.id]?.transfer
                    ? "开始复习"
                    : "开始今天的学习"}
              </button>
            </div>
            <details className="learning-help">
              <summary>查看短文和学习记录</summary>
              <div className="history">
                {checkHistory
                  .slice(-5)
                  .reverse()
                  .map((event, i) => (
                    <p key={`${event.at}-${i}`}>
                      {passages.find((p) => p.id === event.passageId)?.title} ·
                      理解检查{event.firstCorrect ? "首答正确" : "讲解后通过"} ·{" "}
                      {new Date(event.at).toLocaleDateString("zh-CN")}
                    </p>
                  ))}
              </div>
              <div className="passage-grid">
                {passages.map((p) => (
                  <article key={p.id}>
                    <h3>{p.title}</h3>
                    <p>
                      听读 {saved[p.id]?.listened.length ?? 0}/
                      {p.sentences.length} · 跟读{" "}
                      {saved[p.id]?.followed.length ?? 0}/{p.sentences.length}
                    </p>
                    <p>
                      自评独立背出{" "}
                      {
                        Object.values(saved[p.id]?.recalled ?? {}).filter(
                          (v) => v === "independent",
                        ).length
                      }
                      /{p.sentences.length}
                    </p>
                    {saved[p.id]?.dueAt && (
                      <p>
                        建议复习{" "}
                        {new Date(saved[p.id].dueAt!).toLocaleDateString(
                          "zh-CN",
                        )}
                      </p>
                    )}
                    <button disabled={!ready} onClick={() => begin(p.id)}>
                      学习这篇
                    </button>
                  </article>
                ))}
              </div>
            </details>
          </div>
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
              <div className="word-preview">
                <p>
                  第 {sentenceIndex + 1} 句 · 第 {wordIndex + 1} /{" "}
                  {sentenceWords.length} 个词
                </p>
                <h2 lang="en">{currentWord?.word}</h2>
                {wordMode === "recognise" && (
                  <>
                    <p>这个词认识吗？</p>
                    <button
                      className="guided-primary"
                      disabled={saving}
                      onClick={async () => {
                        if (await saveWord("self-known")) setWordMode("check");
                      }}
                    >
                      认识，检查一下
                    </button>
                    <button
                      className="text-button"
                      disabled={saving}
                      onClick={async () => {
                        if (await saveWord("learning")) setWordMode("learn");
                      }}
                    >
                      还不认识，先学这个词
                    </button>
                  </>
                )}
                {wordMode === "learn" && (
                  <>
                    <p>{currentWord?.meaning}</p>
                    <button
                      className="guided-primary"
                      disabled={saving}
                      onClick={async () => {
                        const word = currentWord.word.toLowerCase(), at = new Date().toISOString();
                        if (await saveVocabulary(latest => recordWordExposure(latest, word, at))) { markIntroduced(); nextWord(); }
                      }}
                    >
                      读一遍，继续
                    </button>
                    <button
                      className="text-button"
                      onClick={() => speak([currentWord.word])}
                    >
                      听发音
                    </button>
                    <button
                      className="text-button"
                      disabled={saving}
                      onClick={async () => {
                        if (await saveWord("self-known")) { markIntroduced(); nextWord(); }
                      }}
                    >
                      这个词我已认识，先继续
                    </button>
                    <small>读过只记录为学习中，之后再独立检查。</small>
                  </>
                )}
                {wordMode === "check" && (
                  <>
                    <p>选出这句话中这个词的意思。</p>
                    {meaningChoices(currentWord.word.toLowerCase(), currentWord.meaning).map(
                      (meaning) => (
                        <button
                          className="word-check-choice"
                          key={meaning}
                          disabled={saving}
                          onClick={async () => {
                            const correct = meaning === currentWord.meaning;
                            if (!await saveWord(correct ? "checked" : "learning")) return;
                            if (correct) { markIntroduced(); nextWord(); }
                            else { setWordFeedback("再看一遍词义，然后跟读。"); setWordMode("learn"); }
                          }}
                        >
                          {meaning}
                        </button>
                      ),
                    )}
                  </>
                )}
                {wordFeedback && <p role="status">{wordFeedback}</p>}
                {wordMode === "recognise" &&
                  vocabulary[currentWord?.word.toLowerCase()]?.status ===
                    "checked" && (
                    <button className="text-button" disabled={saving} onClick={nextWord}>
                      稍后复习这个词，先继续
                    </button>
                  )}
              </div>
            ) : stage === 5 ? (
              <div>
                <h3>换个句子，看看是否理解</h3>
                <p lang="en">{check?.question}</p>
                <fieldset>
                  {check?.choices.map((choice, i) => (
                    <label key={choice}>
                      <input
                        type="radio"
                        name="passage-check"
                        disabled={saving}
                        checked={checkChoice === i}
                        onChange={() => setCheckChoice(i)}
                      />
                      {choice}
                    </label>
                  ))}
                </fieldset>
                {checkResult !== null && (
                  <p role="status">
                    {checkResult ? "答对了！" : "再想一想。"}
                    {check?.explanation}
                  </p>
                )}
                <button
                  disabled={saving || checkChoice === null || checkResult === true}
                  onClick={async () => {
                    if (savingRef.current) return;
                    const correct = checkChoice === check?.answer;
                    if (firstCheckCorrect === null) setFirstCheckCorrect(correct);
                    if (!correct) { setCheckResult(false); return; }
                    pendingCheck.current ??= {
                      id: newLearningId(), passageId: passage.id,
                      at: new Date().toISOString(), firstCorrect: firstCheckCorrect ?? correct,
                    };
                    if (!await update({ dueAt: new Date(Date.now() + 86400000).toISOString() }, pendingCheck.current)) return;
                    setCheckResult(true);
                    try { removeLearningItem("english-passage-cursor"); setCursor(null); }
                    catch { setNotice("学习记录已保存，断点清理失败；可正常结束本次学习。"); }
                  }}
                >
                  检查答案
                </button>
                {checkResult && (
                  <button
                    className="secondary"
                    onClick={() => {
                      resetView();
                      setSelected(null);
                    }}
                  >
                    完成今天的学习
                  </button>
                )}
              </div>
            ) : stage < 4 ? (
              <>
                <p className="guide-instruction" role="status">
                  {
                    [
                      "先听这一句，听完跟着读。",
                      "现在跟着读一遍，读完点下面的按钮。",
                      "试着补上空缺的单词，说出完整句子。",
                      "看中文，试着自己说出这一句。",
                    ][stage]
                  }
                </p>
                <div className="sentence-panel">
                  <p className="sentence-english" lang="en">
                    {stage < 2 || revealed
                      ? sentence?.en
                      : stage === 2
                        ? maskTargets(sentence!.en, passage.words)
                        : firstWord
                          ? `${sentence?.en.split(" ")[0]} …`
                          : "试着说出这一句"}
                  </p>
                  <p>{sentence?.zh}</p>
                </div>
                {(stage < 2 || help) && (
                  <details
                    className="sentence-dictionary"
                    open={help || undefined}
                  >
                    <summary>这句话的每个词是什么意思？</summary>
                    <dl>
                      {vocabularyForSentence(sentence!.en).map((word) => (
                        <div key={word.word}>
                          <dt lang="en">{word.word}</dt>
                          <dd>{word.meaning}</dd>
                        </div>
                      ))}
                    </dl>
                  </details>
                )}
                <div className="word-meanings">
                  {passage.words.map((w) => (
                    <span key={w.word}>
                      <strong lang="en">{w.word}</strong> {w.meaning}
                    </span>
                  ))}
                </div>
                {stage === 1 &&
                  progress?.recalled[sentenceIndex] === "independent" && (
                    <button
                      className="text-button"
                      onClick={() => {
                        resetView();
                        setStage(3);
                      }}
                    >
                      这句熟悉，直接试背
                    </button>
                  )}
                <button
                  className="guided-primary"
                  disabled={saving || recording || speaking}
                  onClick={advance}
                >
                  {stage === 0
                    ? "我已看懂，开始跟读"
                    : stage === 1
                      ? "我读完了，试着回忆"
                      : stage === 2
                        ? "我说完了，试着背诵"
                        : sentenceIndex === passage.sentences.length - 1
                          ? "我背完了，试着换词"
                          : "我背完了，学习下一句"}
                </button>
                <button
                  className="text-button"
                  disabled={recording}
                  onClick={() => {
                    setHelp(true);
                    setRevealed(true);
                    setSlow(true);
                    stopPlayback();
                  }}
                >
                  还不会，帮我拆开学
                </button>
                {help && (
                  <div className="lesson">
                    <h3>先理解，再慢慢说</h3>
                    <p>{sentence?.zh}</p>
                    <div className="chunk-list">
                      {sentenceChunks[sentence!.en]?.map((chunk) => (
                        <p key={chunk.en}>
                          <strong lang="en">{chunk.en}</strong>
                          <span>{chunk.zh}</span>
                        </p>
                      ))}
                    </div>
                    <p>先理解一小段，再把整句连起来说。</p>
                    <button onClick={() => speak([sentence!.en])}>
                      慢速听一句
                    </button>
                  </div>
                )}
                <details className="learning-help">
                  <summary>重听、录音和其他帮助</summary>
                  <div className="help-actions">
                    {speaking ? (
                      <button className="text-button" onClick={stopPlayback}>
                        暂停朗读
                      </button>
                    ) : (
                      <button
                        className="text-button"
                        disabled={recording}
                        onClick={() => {
                          if (stage >= 2) setRevealed(true);
                          speak([sentence!.en]);
                        }}
                      >
                        再听一遍
                      </button>
                    )}
                    <label className="inline-control">
                      <input
                        type="checkbox"
                        checked={slow}
                        onChange={(e) => setSlow(e.target.checked)}
                      />
                      慢速播放
                    </label>
                    {stage >= 2 && (
                      <button
                        className="text-button"
                        onClick={() => setRevealed(true)}
                      >
                        看看完整句子
                      </button>
                    )}
                    {stage === 3 && (
                      <button
                        className="text-button"
                        onClick={() => setFirstWord(true)}
                      >
                        提示第一个词
                      </button>
                    )}
                    {stage === 1 && (
                      <>
                        <button
                          className="text-button"
                          disabled={speaking}
                          onClick={() =>
                            microphonePending
                              ? clearRecording()
                              : recording
                                ? recorder.current?.stop()
                                : void record()
                          }
                        >
                          {microphonePending
                            ? "取消麦克风请求"
                            : recording
                              ? "结束录音"
                              : "录音回听"}
                        </button>
                        {recording && (
                          <span role="status">正在录音，最长一分钟</span>
                        )}
                        {recordingUrl && (
                          <audio
                            aria-label="我的跟读录音"
                            controls
                            src={recordingUrl}
                          />
                        )}
                      </>
                    )}
                  </div>
                </details>
                {stage === 3 && (
                  <small>背诵由自己确认，使用帮助会记录为提示下完成。</small>
                )}
              </>
            ) : (
              <div className="transfer">
                <h3>试着换一种说法</h3>
                <p>{passage.transfer.prompt}</p>
                <p className="sentence-english" lang="en">
                  {passage.transfer.template}
                </p>
                <button
                  className="text-button"
                  disabled={saving}
                  onClick={async () => {
                    if (await update({ transferHelpUsed: true })) setHelp(true);
                  }}
                >
                  还不会，先看完整句
                </button>
                {help && (
                  <aside className="feedback" aria-label="换词提示">
                    <p lang="en">{passage.transfer.example}</p>
                    <small>照着句子填一填，再把完整句子读出来。已记录为用过提示。</small>
                  </aside>
                )}
                {progress?.transferHelpUsed === true && !help && (
                  <small>这篇换词练习用过提示，可以再次打开查看。</small>
                )}
                <form
                  onSubmit={async (e) => {
                    e.preventDefault();
                    if (savingRef.current) return;
                    const correct = matchesEnglishAnswer(answer, passage.transfer.answers);
                    if (!correct) { setAnswerResult(false); return; }
                    if (await update({
                        transfer: true,
                        transferHelpUsed: progress?.transferHelpUsed === true
                          ? true
                          : progress?.transfer ? progress.transferHelpUsed : false,
                        dueAt: new Date(Date.now() + 86400000).toISOString(),
                      })) setAnswerResult(true);
                  }}
                >
                  <label htmlFor="transfer-answer">填入一个英文单词</label>
                  <input
                    disabled={saving}
                    id="transfer-answer"
                    autoComplete="off"
                    value={answer}
                    onChange={(e) => {
                      setAnswer(e.target.value);
                      setAnswerResult(null);
                    }}
                  />
                  <button disabled={saving || !answer.trim()} type="submit">
                    检查表达
                  </button>
                </form>
                {answerResult !== null && (
                  <div className="feedback" role="status">
                    <p>
                      {answerResult
                        ? "换词练习完成了，试着把完整句子说出来。"
                        : "再试一次；不认识要填的词，可以先看完整句。"}
                    </p>
                    {answerResult && (
                      <p lang="en">{passage.transfer.example}</p>
                    )}
                  </div>
                )}
                {answerResult && (
                  <button
                    className="guided-primary"
                    onClick={() => {
                      resetView();
                      setStage(5);
                    }}
                  >
                    完成换词，检查理解
                  </button>
                )}
                <button
                  className="text-button"
                  onClick={() => {
                    resetView();
                    setStage(0);
                  }}
                >
                  再听读一遍
                </button>
              </div>
            )}
          </div>
        )}
        <details
          className="goal-panel"
          hidden={progressError || (!passage && view !== "progress")}
          open={false}
          key={passage?.id ?? "overview"}
        >
          <summary>
            {passage
              ? `本篇目标 · 已完成 ${goalDone} / ${goalTotal} 项`
              : `当前课程目标 · 已完成 ${goalDone} / ${goalTotal} 项`}
          </summary>
          <div aria-label="目标与学习证据">
            <div className="section-title">
              <div>
                <h3>{passage ? "这篇短文，我走到哪了" : "距离当前课程目标"}</h3>
                <p>
                  已达成 {goalDone} / {goalTotal} 项阶段目标，还差{" "}
                  {goalTotal - goalDone} 项。
                </p>
              </div>
            </div>
            <progress
              aria-label="课程阶段目标完成情况"
              value={goalDone}
              max={goalTotal}
            />
            <div className="goal-grid">
              {goalItems.map((item) => (
                <div className="goal-card" key={item.passage.id}>
                  <h3>{item.passage.title}</h3>
                  <p>目标能力 · {item.passage.goal}</p>
                  <ul>
                    {item.steps.map((step) => (
                      <li key={step.name}>
                        <span className={step.done ? "goal-done" : ""}>
                          {step.done ? "✓ 已达成" : "待完成"}
                        </span>{" "}
                        {step.name}
                      </li>
                    ))}
                  </ul>
                  <p>
                    已自评独立背出 {item.independent} /{" "}
                    {item.passage.sentences.length} 句
                  </p>
                  <p className="goal-next">
                    {item.next
                      ? `下一小步 · ${item.next}`
                      : "阶段目标已达成，隔天再检查记忆。"}
                  </p>
                  {(saved[item.passage.id]?.transfer || saved[item.passage.id]?.transferHelpUsed) && (
                    <small>
                      {saved[item.passage.id]?.transferHelpUsed === true
                        ? "换词练习 · 用过提示"
                        : saved[item.passage.id]?.transferHelpUsed === false
                          ? "换词练习 · 未使用额外提示"
                          : "换词练习 · 旧记录未区分提示"}
                    </small>
                  )}
                </div>
              ))}
            </div>
            <details className="learning-help">
              <summary>查看目标词和中考目标覆盖</summary>
              <p>
                词汇画像 · 自评认识{" "}
                {
                  Object.values(vocabulary).filter(
                    (w) => w.status === "self-known",
                  ).length
                }{" "}
                个，通过词义检查{" "}
                {
                  Object.values(vocabulary).filter(
                    (w) => w.status === "checked",
                  ).length
                }{" "}
                个，学习中{" "}
                {
                  Object.values(vocabulary).filter(
                    (w) => w.status === "learning",
                  ).length
                }{" "}
                个。
              </p>
              <p>
                本阶段接触的目标词 ·{" "}
                {goalPassages
                  .flatMap((item) => item.words.map((word) => word.word))
                  .join("、")}
              </p>
              <p>
                当前内容覆盖基础词汇、简单句理解和口头练习。每个单词的独立掌握程度仍需专项检查。
              </p>
              <p>
                完整中考目标还包括词汇语法体系、听说、阅读和写作。完整内容清单及能力测评接入后，再显示各领域的目标差距。
              </p>
            </details>
            <small>
              阶段目标依据本应用记录计算。跟读和背诵采用自评，理解检查采用题目作答。中考整体掌握比例尚待完整范围核验。
            </small>
          </div>
        </details>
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
