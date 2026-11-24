"use client";
import { questionWords } from "../modules/learning/question-support";
export default function QuestionUnderstanding({
  prompt,
  wordMeanings,
  expanded = false,
  onExpand,
}: {
  prompt: string;
  wordMeanings?: Record<string, string>;
  expanded?: boolean;
  onExpand?: () => void;
}) {
  const words = questionWords(prompt, wordMeanings);
  return (
    <details
      className="question-understanding"
      open={expanded || undefined}
      onToggle={(event) => {
        if (event.currentTarget.open) onExpand?.();
      }}
    >
      <summary className="word-help-title">
        先读懂题干 <span>查看每个词的意思</span>
      </summary>
      <dl className="question-word-list">
        {words.map((item) => (
          <div key={item.word.toLowerCase()}>
            <dt lang="en">{item.word}</dt>
            <dd>{item.meaning ?? "可结合整句中文理解"}</dd>
          </div>
        ))}
      </dl>
      <small>词义随语境变化，整句中文帮助你连起来理解。</small>
    </details>
  );
}
