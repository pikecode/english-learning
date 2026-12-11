"use client";
import { useEffect, useState } from "react";
import {
  computeStudyRhythm,
  type StudyDestination,
  type StudyRhythmSummary,
} from "../modules/learning/study-rhythm";

export default function AchievementAlbum({
  revision,
  onStart,
}: {
  revision: number;
  onStart: (destination: StudyDestination) => void;
}) {
  const [summary, setSummary] = useState<StudyRhythmSummary | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    const refresh = () => {
      try {
        setSummary(computeStudyRhythm(localStorage, Date.now()));
        setFailed(false);
      } catch {
        setSummary(null);
        setFailed(true);
      }
    };
    refresh();
    window.addEventListener("storage", refresh);
    window.addEventListener("english-learning-change", refresh);
    window.addEventListener("focus", refresh);
    return () => {
      window.removeEventListener("storage", refresh);
      window.removeEventListener("english-learning-change", refresh);
      window.removeEventListener("focus", refresh);
    };
  }, [revision]);

  return (
    <section className="goal-panel achievement-album" aria-label="我的成就图鉴">
      <div className="album-header">
        <div>
          <p className="eyebrow">学习足迹收集</p>
          <h2>我的成就图鉴</h2>
        </div>
        {summary && (
          <strong className="album-count">
            已收集 {summary.unlockedCount} / {summary.totalCards} 张
          </strong>
        )}
      </div>

      {failed ? (
        <p role="alert">成就图鉴暂时无法读取，原记录保留。</p>
      ) : !summary ? (
        <p role="status">正在整理你的成就图鉴…</p>
      ) : (
        <>
          <progress
            aria-label="成就图鉴收集进度"
            value={summary.unlockedCount}
            max={summary.totalCards}
          />
          <p className="scope-note">
            图鉴卡按真实保存的学习记录自动点亮，记录你的坚持与阶段尝试，不代替长期掌握与到期复测。
          </p>
          <div className="album-grid">
            {summary.cards.map((card) => (
              <article
                key={card.id}
                className={`album-card ${card.unlocked ? (card.independent ? "is-independent" : "is-unlocked") : "is-locked"}`}
              >
                <div className="album-card-top">
                  <span className="album-card-code">CARD / {card.code}</span>
                  <span className="album-card-category">{card.category}</span>
                </div>
                <h3>{card.title}</h3>
                <p>{card.summary}</p>
                <div className="album-card-foot">
                  <span className="album-card-stamp">{card.stamp}</span>
                  {!card.unlocked && (
                    <button
                      type="button"
                      className="text-button album-card-go"
                      onClick={() => onStart(card.destination)}
                    >
                      去挑战 →
                    </button>
                  )}
                </div>
                {!card.unlocked && card.target > 1 && (
                  <progress
                    aria-label={`${card.title}进度`}
                    value={card.current}
                    max={card.target}
                  />
                )}
              </article>
            ))}
          </div>
        </>
      )}
    </section>
  );
}
