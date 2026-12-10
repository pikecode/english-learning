"use client";
import {
  maskTargets,
  type Passage,
  type PassageProgress,
} from "../modules/learning/passages";
import {
  sentenceChunks,
  vocabularyForSentence,
} from "../modules/learning/sentence-support";

export default function PassageSentenceStage({
  passage,
  progress,
  sentenceIndex,
  stage,
  revealed,
  firstWord,
  help,
  speaking,
  slow,
  saving,
  recording,
  microphonePending,
  recordingUrl,
  onAdvance,
  onSkipToRecite,
  onNeedHelp,
  onSpeak,
  onStopPlayback,
  onToggleSlow,
  onReveal,
  onFirstWord,
  onToggleRecord,
}: {
  passage: Passage;
  progress: PassageProgress | null;
  sentenceIndex: number;
  stage: number;
  revealed: boolean;
  firstWord: boolean;
  help: boolean;
  speaking: boolean;
  slow: boolean;
  saving: boolean;
  recording: boolean;
  microphonePending: boolean;
  recordingUrl: string;
  onAdvance: () => void;
  onSkipToRecite: () => void;
  onNeedHelp: () => void;
  onSpeak: (texts: string[]) => void;
  onStopPlayback: () => void;
  onToggleSlow: (slow: boolean) => void;
  onReveal: () => void;
  onFirstWord: () => void;
  onToggleRecord: () => void;
}) {
  const sentence = passage.sentences[sentenceIndex];
  if (!sentence) return null;

  return (
    <div className="passage-stage-card">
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
      <div className="sentence-panel passage-sentence-surface">
        <p className="sentence-english" lang="en">
          {stage < 2 || revealed
            ? sentence.en
            : stage === 2
              ? maskTargets(sentence.en, passage.words)
              : firstWord
                ? `${sentence.en.split(" ")[0]} …`
                : "试着说出这一句"}
        </p>
        <p className="passage-sentence-zh">{sentence.zh}</p>
      </div>
      {(stage < 2 || help) && (
        <details
          className="sentence-dictionary"
          open={help || undefined}
        >
          <summary>这句话的每个词是什么意思？</summary>
          <dl>
            {vocabularyForSentence(sentence.en).map((word) => (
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
      {stage === 1 && progress?.recalled[sentenceIndex] === "independent" && (
        <button className="text-button" onClick={onSkipToRecite}>
          这句熟悉，直接试背
        </button>
      )}
      <button
        className="guided-primary course-primary"
        disabled={saving || recording || speaking}
        onClick={onAdvance}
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
        onClick={onNeedHelp}
      >
        还不会，帮我拆开学
      </button>
      {help && (
        <div className="lesson passage-help-card">
          <h3>先理解，再慢慢说</h3>
          <p>{sentence.zh}</p>
          <div className="chunk-list">
            {sentenceChunks[sentence.en]?.map((chunk) => (
              <p key={chunk.en}>
                <strong lang="en">{chunk.en}</strong>
                <span>{chunk.zh}</span>
              </p>
            ))}
          </div>
          <p>先理解一小段，再把整句连起来说。</p>
          <button
            className="course-listen-button word-listen-button"
            onClick={() => onSpeak([sentence.en])}
          >
            慢速听一句
          </button>
        </div>
      )}
      <details className="learning-help">
        <summary>重听、录音和其他帮助</summary>
        <div className="help-actions">
          {speaking ? (
            <button className="text-button" onClick={onStopPlayback}>
              暂停朗读
            </button>
          ) : (
            <button
              className="text-button"
              disabled={recording}
              onClick={() => {
                if (stage >= 2) onReveal();
                onSpeak([sentence.en]);
              }}
            >
              再听一遍
            </button>
          )}
          <label className="inline-control">
            <input
              type="checkbox"
              checked={slow}
              onChange={(e) => onToggleSlow(e.target.checked)}
            />
            慢速播放
          </label>
          {stage >= 2 && (
            <button className="text-button" onClick={onReveal}>
              看看完整句子
            </button>
          )}
          {stage === 3 && (
            <button className="text-button" onClick={onFirstWord}>
              提示第一个词
            </button>
          )}
          {stage === 1 && (
            <>
              <button
                className="text-button"
                disabled={speaking}
                onClick={onToggleRecord}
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
        <small className="scope-note">
          背诵由自己确认，使用帮助会记录为提示下完成。
        </small>
      )}
    </div>
  );
}
