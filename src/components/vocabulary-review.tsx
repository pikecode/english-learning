"use client";
import { newLearningId } from "../modules/learning/id";
import { useRef, useState } from "react";
import { sentenceVocabulary } from "../modules/learning/sentence-support";
import {
  meaningChoices,
  type WordReview,
  type VocabularyProfile,
} from "../modules/learning/vocabulary-profile";
interface Props {
  profile: VocabularyProfile;
  saving: boolean;
  unavailable: boolean;
  onReview: (word: string, review: WordReview) => Promise<boolean>;
  onActiveChange: (active: boolean) => void;
  view: "learn" | "progress";
}
export default function VocabularyReview({
  profile,
  onReview,
  saving,
  unavailable,
  onActiveChange,
  view,
}: Props) {
  const [queue, setQueue] = useState<string[]>([]);
  const [index, setIndex] = useState(0);
  const [choice, setChoice] = useState<string | null>(null);
  const [correctCount, setCorrectCount] = useState(0);
  const [finished, setFinished] = useState(false);
  const submitting = useRef(false);
  const generation = useRef(0);
  const pending = useRef<{ meaning: string; review: WordReview } | null>(null);
  const [sessionId, setSessionId] = useState("");
  const now = Date.now();
  const dueWords = Object.keys(profile)
    .filter((word) => Date.parse(profile[word].dueAt ?? "") <= now)
    .sort(
      (a, b) => Date.parse(profile[a].dueAt!) - Date.parse(profile[b].dueAt!),
    );
  const records = Object.entries(profile)
    .flatMap(([word, item]) =>
      (item.reviews ?? []).map((review) => ({ ...review, word })),
    )
    .sort((a, b) => Date.parse(b.at) - Date.parse(a.at));
  const nextDue = Object.values(profile)
    .map((item) => item.dueAt)
    .filter((date): date is string => Boolean(date))
    .sort()[0];
  function close() {
    generation.current++;
    pending.current = null;
    setQueue([]);
    setFinished(false);
    onActiveChange(false);
  }
  function begin() {
    if (unavailable || saving) return;
    generation.current++;
    pending.current = null;
    setQueue(dueWords.slice(0, 5));
    setIndex(0);
    setChoice(null);
    setCorrectCount(0);
    setFinished(false);
    setSessionId(newLearningId());
    onActiveChange(true);
    window.scrollTo({ top: 0 });
  }
  async function answer(meaning: string) {
    if (choice !== null || submitting.current || saving || unavailable) return;
    submitting.current = true;
    const run = generation.current, word = queue[index];
    const correct = meaning === sentenceVocabulary[word];
    if (pending.current?.meaning !== meaning) pending.current = null;
    pending.current ??= { meaning, review: { id: `${sessionId}-${index}`, at: new Date().toISOString(), correct } };
    try {
      if (await onReview(word, pending.current.review) && run === generation.current) {
        setChoice(meaning);
        setCorrectCount(count => count + Number(correct));
      }
    } finally { submitting.current = false; }
  }
  if (queue.length)
    return (
      <section className="workspace" aria-label="词汇到期复习">
        <button className="text-button" onClick={close}>
          结束本次复习
        </button>
        {finished ? (
          <div className="result">
            <p className="eyebrow">这次复习完成了</p>
            <h2>
              {queue.length} 个词，独立答对 {correctCount} 个
            </h2>
            <p>答错的词已安排明天再练，答对的词会按巩固阶段安排复习。</p>
            <button onClick={close}>回到今日学习</button>
          </div>
        ) : (
          <>
            <p className="eyebrow">
              到期复习 · {index + 1} / {queue.length}
            </p>
            <progress
              value={index + Number(choice !== null)}
              max={queue.length}
              aria-label="词汇复习进度"
            />
            <div className="word-preview">
              <h2 lang="en">{queue[index]}</h2>
              <p>还记得这个词的意思吗？</p>
            </div>
            {meaningChoices(queue[index]).map((meaning) => (
              <button
                key={meaning}
                className="word-check-choice"
                disabled={choice !== null || saving || unavailable}
                onClick={() => answer(meaning)}
              >
                {meaning}
              </button>
            ))}
            {choice !== null && (
              <div className="feedback" role="status">
                <h3>
                  {choice === sentenceVocabulary[queue[index]]
                    ? "记住了，做得好"
                    : "再巩固一下这个词"}
                </h3>
                <p>
                  {queue[index]} · {sentenceVocabulary[queue[index]]}
                </p>
                <p>
                  下次复习{" "}
                  {new Date(profile[queue[index]].dueAt!).toLocaleDateString(
                    "zh-CN",
                  )}
                </p>
                <button
                  onClick={() => {
                    if (index === queue.length - 1) setFinished(true);
                    else {
                      pending.current = null;
                      setIndex(index + 1);
                      setChoice(null);
                    }
                  }}
                >
                  {index === queue.length - 1 ? "查看复习结果" : "继续下一个词"}
                </button>
              </div>
            )}
          </>
        )}
      </section>
    );
  if (unavailable) return null;
  if (!Object.keys(profile).length) return null;
  if (view === "progress")
    return (
      <section className="goal-panel">
        <h2>词汇记忆进展</h2>
        <div className="metrics">
          <div>
            <strong>
              {
                Object.values(profile).filter(
                  (item) => item.status === "learning",
                ).length
              }
            </strong>
            <span>学习中</span>
          </div>
          <div>
            <strong>
              {
                Object.values(profile).filter(
                  (item) => item.status === "checked",
                ).length
              }
            </strong>
            <span>通过词义检查</span>
          </div>
          <div>
            <strong>
              {
                Object.values(profile).filter((item) => (item.level ?? 0) >= 2)
                  .length
              }
            </strong>
            <span>通过两轮延迟复测</span>
          </div>
          <div>
            <strong>{dueWords.length}</strong>
            <span>当前到期</span>
          </div>
        </div>
        <h3 className="review-history-title">最近的复习证据</h3>
        {records.length ? (
          records.slice(0, 5).map((item) => (
            <p key={item.id}>
              {item.word} · {item.correct ? "独立答对" : "需要巩固"} ·{" "}
              {new Date(item.at).toLocaleDateString("zh-CN")}
            </p>
          ))
        ) : (
          <p>词汇学习后会安排隔天检查，复习记录会保存在这里。</p>
        )}
        <small>当前统计覆盖样例词汇，词义选择是掌握证据的一部分。</small>
      </section>
    );
  if (!dueWords.length)
    return nextDue ? (
      <p className="scope-note">
        下次词汇复习 {new Date(nextDue).toLocaleDateString("zh-CN")}
      </p>
    ) : null;
  return (
    <section className="review-banner">
      <div>
        <h3>
          {dueWords.length
            ? `${dueWords.length} 个词，到了复习时间`
            : "给记忆留一点巩固的时间"}
        </h3>
        <p>
          {dueWords.length
            ? "先用一小组复习，看看哪些词还记得。"
            : nextDue
              ? `下一次复习 ${new Date(nextDue).toLocaleDateString("zh-CN")}`
              : "开始学词后，应用会自动安排隔天复习。"}
        </p>
      </div>
      {dueWords.length > 0 && (
        <button disabled={saving || unavailable} onClick={begin}>开始复习 · 最多 5 词</button>
      )}
    </section>
  );
}
