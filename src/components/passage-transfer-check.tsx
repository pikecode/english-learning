"use client";
import { matchesEnglishAnswer } from "../modules/learning/answers";
import type { Passage, PassageProgress } from "../modules/learning/passages";

export function PassageTransferStage({
  passage,
  progress,
  help,
  saving,
  answer,
  answerResult,
  onRequestHelp,
  onChangeAnswer,
  onSubmitAnswer,
  onProceedCheck,
  onReplay,
}: {
  passage: Passage;
  progress: PassageProgress | null;
  help: boolean;
  saving: boolean;
  answer: string;
  answerResult: boolean | null;
  onRequestHelp: () => void;
  onChangeAnswer: (value: string) => void;
  onSubmitAnswer: (correct: boolean) => void;
  onProceedCheck: () => void;
  onReplay: () => void;
}) {
  return (
    <div className="transfer passage-stage-card">
      <h3>试着换一种说法</h3>
      <p>{passage.transfer.prompt}</p>
      <div className="sentence-panel passage-sentence-surface">
        <p className="sentence-english" lang="en">
          {passage.transfer.template}
        </p>
      </div>
      <button
        className="text-button"
        disabled={saving}
        onClick={onRequestHelp}
      >
        还不会，先看完整句
      </button>
      {help && (
        <aside className="feedback" aria-label="换词提示">
          <p lang="en">{passage.transfer.example}</p>
          <small>
            照着句子填一填，再把完整句子读出来。已记录为用过提示。
          </small>
        </aside>
      )}
      {progress?.transferHelpUsed === true && !help && (
        <small className="scope-note">
          这篇换词练习用过提示，可以再次打开查看。
        </small>
      )}
      <form
        className="passage-transfer-form"
        onSubmit={(e) => {
          e.preventDefault();
          const correct = matchesEnglishAnswer(
            answer,
            passage.transfer.answers,
          );
          onSubmitAnswer(correct);
        }}
      >
        <label htmlFor="transfer-answer">填入一个英文单词</label>
        <input
          className="skill-input"
          disabled={saving}
          id="transfer-answer"
          autoComplete="off"
          autoCapitalize="off"
          spellCheck={false}
          value={answer}
          onChange={(e) => onChangeAnswer(e.target.value)}
        />
        <button
          className="course-primary"
          disabled={saving || !answer.trim()}
          type="submit"
        >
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
          {answerResult && <p lang="en">{passage.transfer.example}</p>}
        </div>
      )}
      {answerResult && (
        <button
          className="guided-primary course-primary"
          onClick={onProceedCheck}
        >
          完成换词，检查理解
        </button>
      )}
      <button className="text-button" onClick={onReplay}>
        再听读一遍
      </button>
    </div>
  );
}

export function PassageCheckStage({
  check,
  saving,
  checkChoice,
  checkResult,
  onSelectChoice,
  onSubmitCheck,
  onFinish,
}: {
  check: {
    question: string;
    choices: readonly string[];
    answer: number;
    explanation: string;
  } | null;
  saving: boolean;
  checkChoice: number | null;
  checkResult: boolean | null;
  onSelectChoice: (index: number) => void;
  onSubmitCheck: () => void;
  onFinish: () => void;
}) {
  return (
    <div className="passage-stage-card">
      <h3>换个句子，看看是否理解</h3>
      <p className="passage-check-question" lang="en">
        {check?.question}
      </p>
      <fieldset className="word-choice-list">
        {check?.choices.map((choice, i) => (
          <label key={choice} className={checkChoice === i ? "selected" : ""}>
            <input
              type="radio"
              name="passage-check"
              disabled={saving}
              checked={checkChoice === i}
              onChange={() => onSelectChoice(i)}
            />
            <span>{choice}</span>
          </label>
        ))}
      </fieldset>
      {checkResult !== null && (
        <p className="feedback" role="status">
          {checkResult ? "答对了！" : "再想一想。"}
          {check?.explanation}
        </p>
      )}
      <button
        className="course-primary"
        disabled={saving || checkChoice === null || checkResult === true}
        onClick={onSubmitCheck}
      >
        检查答案
      </button>
      {checkResult && (
        <button className="secondary course-primary" onClick={onFinish}>
          完成今天的学习
        </button>
      )}
    </div>
  );
}
