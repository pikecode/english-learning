"use client";
import NoticeListening from "./notice-listening";
import AudioSpeedToggle from "./audio-speed-toggle";
import { matchesEnglishAnswer } from "../modules/learning/answers";
import type { SkillRecord } from "../modules/learning/skills";
import type { listeningTasks } from "../modules/learning/skill-content";

type ListeningTask = (typeof listeningTasks)[number];

export default function SkillsListeningStage({
  task,
  reason,
  saving,
  busy,
  plays,
  heard,
  assisted,
  result,
  answer,
  onPlay,
  onChangeAnswer,
  onMarkHelp,
  onSubmitSingle,
  onSaveMany,
  onNoticeResult,
  onNext,
}: {
  task: ListeningTask;
  reason: string;
  saving: boolean;
  busy: boolean;
  plays: number;
  heard: boolean;
  assisted: boolean;
  result: boolean | null;
  answer: string;
  onPlay: () => void;
  onChangeAnswer: (value: string) => void;
  onMarkHelp: () => void;
  onSubmitSingle: (correct: boolean) => void;
  onSaveMany: (records: SkillRecord[]) => Promise<boolean>;
  onNoticeResult: (correct: boolean) => void;
  onNext: (repeat: boolean) => void;
}) {
  return (
    <>
      <p className="scope-note" aria-label="听记安排">
        {reason}
      </p>
      {!task.noticeId && <p>听句子，补全表示动作的关键词。</p>}
      <div className="audio-control-row">
        <button
          className={`course-listen-button word-listen-button${busy ? " is-playing" : ""}`}
          disabled={saving || busy || result !== null}
          onClick={onPlay}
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
          {busy ? "正在播放…" : task.noticeId ? "播放通知" : "播放句子"}
        </button>
        <AudioSpeedToggle disabled={saving || busy || result !== null} />
      </div>
      <p className="scope-note">
        已请求播放 {plays} 次 ·{" "}
        {heard
          ? "本轮已完整播放"
          : result !== null
            ? "本轮借助提示完成"
            : "听完后提交；需要时可查看文字稿"}
      </p>
      {task.noticeId ? (
        <NoticeListening
          saving={saving}
          noticeId={task.noticeId}
          requested={plays > 0}
          completedPlayback={heard}
          retryAssisted={assisted}
          onSave={onSaveMany}
          onResult={onNoticeResult}
          onNext={onNext}
        />
      ) : (
        <>
          <form
            className="skills-listening-form"
            onSubmit={(event) => {
              event.preventDefault();
              if (plays === 0 || (!heard && !assisted)) return;
              onSubmitSingle(matchesEnglishAnswer(answer, task.answers));
            }}
          >
            <label htmlFor="listening-answer" lang="en">
              {task.template}
            </label>
            <input
              className="skill-input"
              id="listening-answer"
              autoComplete="off"
              autoCapitalize="off"
              spellCheck={false}
              value={answer}
              disabled={saving || result !== null}
              onChange={(event) => onChangeAnswer(event.target.value)}
            />
            <button
              className="guided-primary course-primary"
              disabled={
                saving ||
                !answer.trim() ||
                result !== null ||
                plays === 0 ||
                (!heard && !assisted)
              }
            >
              检查听记
            </button>
          </form>
          <details
            onToggle={(event) => {
              if (event.currentTarget.open) onMarkHelp();
            }}
            hidden={saving}
            className="learning-help"
          >
            <summary>需要帮助，查看文字稿</summary>
            <p lang="en">{task.sentence}</p>
            <p>{task.translation}</p>
          </details>
          {result !== null && (
            <div className="feedback">
              <h3>{result ? "关键词记对了" : "再听一遍，关注表示动作的词"}</h3>
              <p>{task.explanation}</p>
              <button
                className="course-primary"
                onClick={() => onNext(result === false)}
              >
                再练一次
              </button>
            </div>
          )}
        </>
      )}
    </>
  );
}
