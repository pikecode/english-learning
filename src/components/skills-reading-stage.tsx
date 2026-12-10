"use client";
import ReadingMaterial from "./reading-material";
import { readingTexts } from "../modules/learning/reading";
import type { readingTasks } from "../modules/learning/skill-content";

type ReadingTask = (typeof readingTasks)[number];

export default function SkillsReadingStage({
  task,
  reason,
  saving,
  choice,
  result,
  onMarkHelp,
  onSelectChoice,
  onSubmit,
  onNext,
}: {
  task: ReadingTask;
  reason: string;
  saving: boolean;
  choice: number | null;
  result: boolean | null;
  onMarkHelp: () => void;
  onSelectChoice: (index: number) => void;
  onSubmit: (correct: boolean) => void;
  onNext: (repeat: boolean) => void;
}) {
  return (
    <>
      <p className="scope-note" aria-label="阅读安排">
        {reason}
      </p>
      <ReadingMaterial
        task={task}
        disabled={saving}
        submitted={result !== null}
        onHelp={onMarkHelp}
      />
      <fieldset className="word-choice-list" disabled={saving || result !== null}>
        <legend>{task.question}</legend>
        {task.choices.map((option, i) => (
          <label key={option} className={choice === i ? "selected" : ""}>
            <input
              type="radio"
              name="reading-place"
              checked={choice === i}
              onChange={() => onSelectChoice(i)}
            />
            <span>{option}</span>
          </label>
        ))}
      </fieldset>
      <div className="sticky-action-bar">
        <button
          className="course-primary"
          disabled={saving || choice === null || result !== null}
          onClick={() => onSubmit(choice === task.answer)}
        >
          检查阅读
        </button>
      </div>
      {result !== null && (
        <div className="feedback">
          <h3>
            {result
              ? task.success
              : task.textId
                ? "回到原文，再核对一下依据"
                : "回到安排表，再核对一下信息"}
          </h3>
          <p>{task.explanation}</p>
          {task.textId && (
            <div className="reading-evidence" aria-label="原文依据">
              {task.evidence?.map((index) => {
                const sentence = readingTexts.find(
                  (text) => text.id === task.textId,
                )!.sentences[index];
                return (
                  <p key={index}>
                    <strong>第 {index + 1} 句：</strong>
                    <span lang="en">{sentence.en}</span>
                  </p>
                );
              })}
            </div>
          )}
          <button
            className="course-primary"
            onClick={() => onNext(result === false)}
          >
            {task.textId ? (result ? "继续下一题" : "再练这一题") : "再练一次"}
          </button>
        </div>
      )}
    </>
  );
}
