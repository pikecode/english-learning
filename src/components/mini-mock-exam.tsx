"use client";
import { useEffect, useRef, useState } from "react";
import {
  appendMiniMockRecord,
  buildMiniMockPaper,
  miniMockStorageKey,
  mockLevels,
  readMiniMockHistory,
  type MiniMockRecord,
  type MockLevelId,
  type MockQuestion,
  type MockSectionKind,
} from "../modules/learning/mini-mock";
import { newLearningId } from "../modules/learning/id";
import { localOwner } from "../modules/storage/identity";
import { learningChangeEvent } from "../modules/storage/learning-store";
import {
  playCorrectChime,
  playUnlockFanfare,
} from "../modules/client/sound-fx";

const sectionNames: Record<MockSectionKind, string> = {
  grammar: "语法选择",
  "word-form": "词形转换",
  sentences: "句型改写",
  reading: "阅读理解",
};

function mockStars(score: number): number {
  return score >= 8 ? 3 : score >= 7 ? 2 : score >= 5 ? 1 : 0;
}

function starString(stars: number): string {
  return `${"★".repeat(stars)}${"☆".repeat(3 - stars)}`;
}

export default function MiniMockExam({
  onClose,
  onPracticeSection,
}: {
  onClose: () => void;
  onPracticeSection: (section: MockSectionKind, lessonId?: string) => void;
}) {
  const [history, setHistory] = useState<MiniMockRecord[]>([]);
  const [levelId, setLevelId] = useState<MockLevelId | null>(null);
  const [paperRound, setPaperRound] = useState(0);
  const [paper, setPaper] = useState<MockQuestion[]>([]);
  const [answers, setAnswers] = useState<Record<string, string | number>>({});
  const [submitted, setSubmitted] = useState<MiniMockRecord | null>(null);
  const startedAt = useRef<number>(0);

  useEffect(() => {
    try {
      const key = miniMockStorageKey(localOwner());
      setHistory(readMiniMockHistory(localStorage.getItem(key)));
    } catch {
      setHistory([]);
    }
  }, []);

  function startLevel(id: MockLevelId, explicitRound?: number) {
    const levelHistory = history.filter((r) => r.levelId === id);
    const nextRound = explicitRound ?? levelHistory.length;
    const recentIds = new Set<string>(
      levelHistory
        .slice(-2)
        .flatMap((r) => r.questionIds ?? []),
    );
    const nextPaper = buildMiniMockPaper(id, nextRound, recentIds);
    setLevelId(id);
    setPaperRound(nextRound);
    setPaper(nextPaper);
    setAnswers({});
    setSubmitted(null);
    startedAt.current = Date.now();
    window.scrollTo({ top: 0 });
  }

  function isCorrect(q: MockQuestion, value: string | number | undefined): boolean {
    if (value === undefined || value === "") return false;
    if (q.kind === "choice") return value === q.correctChoice;
    return Boolean(q.checkText && typeof value === "string" && q.checkText(value));
  }

  function submitPaper() {
    if (!levelId || !paper.length) return;
    const sections: Record<MockSectionKind, { correct: number; total: number }> = {
      grammar: { correct: 0, total: 0 },
      "word-form": { correct: 0, total: 0 },
      sentences: { correct: 0, total: 0 },
      reading: { correct: 0, total: 0 },
    };
    let score = 0;
    for (const q of paper) {
      sections[q.section].total++;
      if (isCorrect(q, answers[q.id])) {
        score++;
        sections[q.section].correct++;
      }
    }
    const record: MiniMockRecord = {
      id: newLearningId(),
      levelId,
      at: new Date().toISOString(),
      score,
      total: paper.length,
      durationSec: Math.max(1, Math.round((Date.now() - startedAt.current) / 1000)),
      sections,
      paperRound,
      questionIds: paper.map((q) => q.id),
    };
    const next = appendMiniMockRecord(history, record);
    setHistory(next);
    setSubmitted(record);
    if (score >= 8) playUnlockFanfare();
    else if (score >= 5) playCorrectChime();
    try {
      localStorage.setItem(miniMockStorageKey(localOwner()), JSON.stringify(next));
      window.dispatchEvent(new Event(learningChangeEvent));
    } catch {
      /* Score remains visible on screen even if storage is unavailable. */
    }
    window.scrollTo({ top: 0 });
  }

  const answeredCount = paper.filter(
    (q) => answers[q.id] !== undefined && String(answers[q.id]).trim() !== "",
  ).length;

  return (
    <section className="workspace mini-mock" aria-label="初三基础闯关小模考">
      <button type="button" className="text-button" onClick={onClose}>
        返回今日学习
      </button>

      {!levelId ? (
        <>
          <p className="eyebrow">阶段闯关测验 · 约 10–15 分钟</p>
          <h1>初三基础闯关小模考</h1>
          <p className="scope-note">
            每关 10 题，覆盖上海中考高频保底分板块（语法 + 词形转换 + 句型改写 + 阅读）。交卷立刻出分项诊断，错题一键直达对应专项重练。
          </p>
          <div className="mock-level-list">
            {mockLevels.map((level) => {
              const latest = [...history].reverse().find((r) => r.levelId === level.id);
              const best = history
                .filter((r) => r.levelId === level.id)
                .reduce((max, r) => Math.max(max, r.score), -1);
              return (
                <article key={level.id} className="mock-level-card">
                  <div className="mock-level-head">
                    <h2>{level.title}</h2>
                    <span className="mock-level-time">约 {level.minutes} 分钟</span>
                  </div>
                  <p>{level.subtitle}</p>
                  {latest && (
                    <p className="mock-level-record">
                      最高 <strong>{best} / {latest.total}</strong> ·{" "}
                      <span className="mock-stars">{starString(mockStars(best))}</span>{" "}
                      {best >= 8 ? "（已达标通关 ✓）" : "（满 8/10 获三星通关）"}
                    </p>
                  )}
                  <button
                    type="button"
                    className="course-primary"
                    onClick={() => startLevel(level.id)}
                  >
                    {latest ? `再测一次（换第 ${history.filter((r) => r.levelId === level.id).length + 1} 套新卷）` : "开始本关测验"}
                  </button>
                </article>
              );
            })}
          </div>
        </>
      ) : submitted ? (
        <div className="mock-result">
          <p className="eyebrow">
            {mockLevels.find((l) => l.id === levelId)?.title} · 测验结果
          </p>
          <h1>
            本次得分：{submitted.score} / {submitted.total} 题
          </h1>
          <p className="mock-result-stars">
            <strong>{starString(mockStars(submitted.score))}</strong>{" "}
            {submitted.score >= 8
              ? "本关达标通关！可以尝试下一关或巩固错题。"
              : `离本关三星通关（8/10）还差 ${8 - submitted.score} 题，点下方补完薄弱项再来刷新！`}
          </p>
          <p className="scope-note">
            用时 {Math.floor(submitted.durationSec / 60)} 分 {submitted.durationSec % 60} 秒 ·
            本测验用于定位当前保底短板，不替代完整中考真题卷。
          </p>
          <div className="mock-section-breakdown">
            {(Object.entries(submitted.sections) as [MockSectionKind, { correct: number; total: number }][])
              .filter(([, stat]) => stat.total > 0)
              .map(([sec, stat]) => {
                const weak = stat.correct < stat.total;
                const firstWeakLesson = paper.find(
                  (q) => q.section === sec && !isCorrect(q, answers[q.id]) && q.lessonId,
                )?.lessonId;
                return (
                  <div key={sec} className={`mock-breakdown-row${weak ? " is-weak" : ""}`}>
                    <div>
                      <strong>{sectionNames[sec]}</strong>
                      <span>
                        对 {stat.correct} / {stat.total} 题
                      </span>
                    </div>
                    {weak && (
                      <button
                        type="button"
                        className="secondary"
                        onClick={() => onPracticeSection(sec, firstWeakLesson)}
                      >
                        去补这项 →
                      </button>
                    )}
                  </div>
                );
              })}
          </div>
          <div className="mock-review-list">
            <h2>逐题解析</h2>
            {paper.map((q, idx) => {
              const ok = isCorrect(q, answers[q.id]);
              const userText =
                q.kind === "choice"
                  ? typeof answers[q.id] === "number"
                    ? q.choices?.[answers[q.id] as number] ?? "未作答"
                    : "未作答"
                  : String(answers[q.id] ?? "").trim() || "未作答";
              return (
                <article
                  key={q.id}
                  className={`mock-review-item ${ok ? "is-correct" : "is-wrong"}`}
                >
                  <p className="eyebrow">
                    第 {idx + 1} 题 · {q.sectionLabel} · {ok ? "答对了 ✓" : "需巩固"}
                  </p>
                  <p lang="en"><strong>{q.prompt}</strong></p>
                  <p>你的作答：<span lang="en">{userText}</span></p>
                  {!ok && <p>参考答案：<strong lang="en">{q.modelAnswer}</strong></p>}
                  <small>{q.explanation}</small>
                </article>
              );
            })}
          </div>
          <div className="grammar-result-actions">
            <button
              type="button"
              className="secondary"
              onClick={() => startLevel(levelId, paperRound + 1)}
            >
              换一套新卷再战
            </button>
            <button type="button" className="secondary" onClick={() => setLevelId(null)}>
              换一关再测
            </button>
            <button type="button" className="course-primary" onClick={onClose}>
              回到今日学习
            </button>
          </div>
        </div>
      ) : (
        <form
          className="mock-paper"
          onSubmit={(e) => {
            e.preventDefault();
            submitPaper();
          }}
        >
          <p className="eyebrow">
            {mockLevels.find((l) => l.id === levelId)?.title} · 第 {paperRound + 1} 套新卷 · 已答 {answeredCount} / {paper.length} 题
          </p>
          <h1>按自己节奏做完，不会的可以先空着交卷看解析</h1>
          <progress value={answeredCount} max={paper.length} />
          <div className="mock-questions">
            {paper.map((q, idx) => (
              <article key={q.id} className="mock-question-card">
                <p className="eyebrow">
                  第 {idx + 1} / {paper.length} 题 · {q.sectionLabel}
                </p>
                <h3>{q.title}</h3>
                {q.context && <p className="mock-reading-passage" lang="en">{q.context}</p>}
                <p className="mock-prompt" lang="en">{q.prompt}</p>
                {q.translation && <p className="scope-note">{q.translation}</p>}
                {q.instruction && <p className="mock-instruction">{q.instruction}</p>}
                {q.kind === "choice" && q.choices ? (
                  <div className="mock-choices" role="radiogroup" aria-label={`第 ${idx + 1} 题选项`}>
                    {q.choices.map((choice, cIdx) => (
                      <label
                        key={choice}
                        className={answers[q.id] === cIdx ? "selected" : ""}
                      >
                        <input
                          type="radio"
                          name={q.id}
                          checked={answers[q.id] === cIdx}
                          onChange={() =>
                            setAnswers((prev) => ({ ...prev, [q.id]: cIdx }))
                          }
                        />
                        <span lang="en">{choice}</span>
                      </label>
                    ))}
                  </div>
                ) : (
                  <label className="word-spelling-label">
                    {q.baseWord ? `填入 ${q.baseWord}（${q.baseMeaning}）的适当形式` : "写出改写后的完整英文句子"}
                    <input
                      className="skill-input"
                      autoComplete="off"
                      autoCapitalize="off"
                      spellCheck={false}
                      value={typeof answers[q.id] === "string" ? (answers[q.id] as string) : ""}
                      onChange={(e) =>
                        setAnswers((prev) => ({ ...prev, [q.id]: e.target.value }))
                      }
                      placeholder={q.baseWord ? "输入一个英文单词" : "输入完整英文句子"}
                    />
                  </label>
                )}
              </article>
            ))}
          </div>
          <div className="sticky-action-bar">
            <button type="submit" className="course-primary">
              交卷看诊断（已答 {answeredCount}/{paper.length}）
            </button>
          </div>
        </form>
      )}
    </section>
  );
}
