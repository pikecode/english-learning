"use client";
import { passages, type Passage, type PassageState } from "../modules/learning/passages";
import { unknownWordCount, type VocabularyProfile } from "../modules/learning/vocabulary-profile";

export default function PassageSelector({
  view,
  ready,
  recommendation,
  linkedWords,
  vocabulary,
  saved,
  cursorPresent,
  checkHistory,
  onBegin,
}: {
  view: "learn" | "progress";
  ready: boolean;
  recommendation: Passage;
  linkedWords: number;
  vocabulary: VocabularyProfile;
  saved: PassageState;
  cursorPresent: boolean;
  checkHistory: { passageId: string; at: string; firstCorrect: boolean }[];
  onBegin: (id: string) => void;
}) {
  return (
    <div hidden={view !== "learn"}>
      <div className="today passage-today-card">
        <p className="eyebrow">今天的小目标 · 约 5 分钟</p>
        <h3>{recommendation.title}</h3>
        <p>{recommendation.goal}</p>
        {linkedWords > 0 && (
          <p className="scope-note">
            这篇会用到 {linkedWords} 个你学过的词卡目标词，在句子里再读一遍。
          </p>
        )}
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
          className="course-primary"
          disabled={!ready}
          onClick={() => onBegin(recommendation.id)}
        >
          {cursorPresent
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
                听读 {saved[p.id]?.listened.length ?? 0}/{p.sentences.length} ·
                跟读 {saved[p.id]?.followed.length ?? 0}/{p.sentences.length}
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
                  {new Date(saved[p.id].dueAt!).toLocaleDateString("zh-CN")}
                </p>
              )}
              <button disabled={!ready} onClick={() => onBegin(p.id)}>
                学习这篇
              </button>
            </article>
          ))}
        </div>
      </details>
    </div>
  );
}
