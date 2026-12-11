"use client";
import { useEffect, useState } from "react";
import {
  computeStudyRhythm,
  type StudyDestination,
  type StudyRhythmSummary,
} from "../modules/learning/study-rhythm";
import StudyIcon, { type StudyIconName } from "./study-icons";

const cardIcons: Record<string, StudyIconName> = {
  "notice-detective": "course",
  "word-icebreaker": "words",
  "word-thirty": "compass",
  "word-independent": "shield",
  "passage-reader": "passages",
  "passage-transfer": "sentences",
  "grammar-clear": "grammar",
  "skills-explorer": "skills",
  "sentence-builder": "word-form",
  "weekly-keeper": "flame",
};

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
    <section className="achievement-album-wrap" aria-label="我的成就图鉴">
      {failed ? (
        <p role="alert" className="feedback">成就图鉴暂时无法读取，原记录保留。</p>
      ) : !summary ? (
        <p role="status">正在整理你的成长段位与图鉴…</p>
      ) : (
        <>
          <div className="rank-showcase" aria-label="我的成长段位">
            <div className="rank-showcase-top">
              <div className="rank-emblem">
                <StudyIcon name="trophy" size={24} />
                <span>Lv.{summary.rank.level}</span>
              </div>
              <div className="rank-showcase-meta">
                <h2>{summary.rank.title}</h2>
                <p>
                  累计 <strong>{summary.rank.points}</strong> 成长点 · 坚持{" "}
                  <strong>{summary.totalActiveDays}</strong> 天 · 已点亮{" "}
                  <strong>{summary.unlockedCount}/{summary.totalCards}</strong> 枚徽章
                </p>
              </div>
            </div>
            <div className="rank-xp-track" aria-label="段位升级进度">
              <div
                className="rank-xp-fill"
                style={{ width: `${summary.rank.progressPercent}%` }}
              />
            </div>
            <p className="rank-xp-caption">
              {summary.rank.nextFloor !== null
                ? `再攒 ${summary.rank.remainingToNext} 点即可晋升 Lv.${summary.rank.level + 1}，加油！`
                : "已达到最高成长段位 Lv.8 中考冲刺王，太棒了！"}
            </p>
          </div>

          <div className="album-section-head">
            <h2>成就徽章图鉴</h2>
            <strong className="album-count">
              {summary.unlockedCount} / {summary.totalCards} 已点亮
            </strong>
          </div>
          <div className="album-grid">
            {summary.cards.map((card) => (
              <article
                key={card.id}
                className={`album-card ${card.unlocked ? (card.independent ? "is-independent" : "is-unlocked") : "is-locked"}`}
              >
                <div className="album-card-top">
                  <span className="album-badge-icon">
                    <StudyIcon
                      name={cardIcons[card.id] ?? "star"}
                      size={18}
                    />
                  </span>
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
                      去解锁 →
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
          <details className="hero-rule-note">
            <summary>段位与徽章说明</summary>
            <small>
              所有段位点数与徽章均按你的真实学习记录自动复算，求助不扣分；长期掌握仍以独立答对和间隔复测为准。
            </small>
          </details>
        </>
      )}
    </section>
  );
}
