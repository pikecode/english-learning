"use client";
import {
  meaningChoices,
  recordWordExposure,
  type VocabularyProfile,
  type WordStatus,
} from "../modules/learning/vocabulary-profile";

export default function PassageWordStage({
  sentenceIndex,
  wordIndex,
  totalWords,
  currentWord,
  wordMode,
  wordFeedback,
  vocabulary,
  saving,
  onSaveWord,
  onSaveVocabulary,
  onSetWordMode,
  onSetWordFeedback,
  onMarkIntroduced,
  onNextWord,
  onSpeak,
}: {
  sentenceIndex: number;
  wordIndex: number;
  totalWords: number;
  currentWord?: { word: string; meaning: string };
  wordMode: "recognise" | "learn" | "check";
  wordFeedback: string;
  vocabulary: VocabularyProfile;
  saving: boolean;
  onSaveWord: (status: WordStatus) => Promise<boolean>;
  onSaveVocabulary: (
    change: (profile: VocabularyProfile) => VocabularyProfile,
  ) => Promise<boolean>;
  onSetWordMode: (mode: "recognise" | "learn" | "check") => void;
  onSetWordFeedback: (message: string) => void;
  onMarkIntroduced: () => void;
  onNextWord: () => void;
  onSpeak: (texts: string[]) => void;
}) {
  if (!currentWord) return null;

  return (
    <div className="word-preview passage-stage-card">
      <p className="lesson-position">
        第 {sentenceIndex + 1} 句 · 第 {wordIndex + 1} / {totalWords} 个词
      </p>
      <h2 className="passage-word-heading" lang="en">
        {currentWord.word}
      </h2>
      {wordMode === "recognise" && (
        <>
          <p className="passage-stage-prompt">这个词认识吗？</p>
          <button
            className="guided-primary course-primary"
            disabled={saving}
            onClick={async () => {
              if (await onSaveWord("self-known")) onSetWordMode("check");
            }}
          >
            认识，检查一下
          </button>
          <button
            className="text-button"
            disabled={saving}
            onClick={async () => {
              if (await onSaveWord("learning")) onSetWordMode("learn");
            }}
          >
            还不认识，先学这个词
          </button>
        </>
      )}
      {wordMode === "learn" && (
        <>
          <p className="passage-word-meaning">{currentWord.meaning}</p>
          <button
            className="course-listen-button word-listen-button"
            onClick={() => onSpeak([currentWord.word])}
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
            听发音
          </button>
          <button
            className="guided-primary course-primary"
            disabled={saving}
            onClick={async () => {
              const word = currentWord.word.toLowerCase();
              const at = new Date().toISOString();
              if (
                await onSaveVocabulary((latest) =>
                  recordWordExposure(latest, word, at),
                )
              ) {
                onMarkIntroduced();
                onNextWord();
              }
            }}
          >
            读一遍，继续
          </button>
          <button
            className="text-button"
            disabled={saving}
            onClick={async () => {
              if (await onSaveWord("self-known")) {
                onMarkIntroduced();
                onNextWord();
              }
            }}
          >
            这个词我已认识，先继续
          </button>
          <small className="scope-note">
            读过只记录为学习中，之后再独立检查。
          </small>
        </>
      )}
      {wordMode === "check" && (
        <>
          <p className="passage-stage-prompt">选出这句话中这个词的意思。</p>
          <div className="passage-word-choices">
            {meaningChoices(
              currentWord.word.toLowerCase(),
              currentWord.meaning,
            ).map((meaning) => (
              <button
                className="word-check-choice"
                key={meaning}
                disabled={saving}
                onClick={async () => {
                  const correct = meaning === currentWord.meaning;
                  if (!(await onSaveWord(correct ? "checked" : "learning")))
                    return;
                  if (correct) {
                    onMarkIntroduced();
                    onNextWord();
                  } else {
                    onSetWordFeedback("再看一遍词义，然后跟读。");
                    onSetWordMode("learn");
                  }
                }}
              >
                {meaning}
              </button>
            ))}
          </div>
        </>
      )}
      {wordFeedback && <p role="status">{wordFeedback}</p>}
      {wordMode === "recognise" &&
        vocabulary[currentWord.word.toLowerCase()]?.status === "checked" && (
          <button
            className="text-button"
            disabled={saving}
            onClick={onNextWord}
          >
            稍后复习这个词，先继续
          </button>
        )}
    </div>
  );
}
