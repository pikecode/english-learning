"use client";
import { useEffect, useState } from "react";
import {
  computeStudyRhythm,
  type StudyDestination,
  type StudyRhythmSummary,
} from "../modules/learning/study-rhythm";

const quickModules: {
  destination: StudyDestination;
  title: string;
  meta: string;
  tag: string;
}[] = [
  { destination: "words", title: "背 5 个词卡", meta: "1,619 词 · 例句跟读", tag: "词汇" },
  { destination: "passages", title: "听读一篇短文", meta: "36 篇 · 听读背诵换词", tag: "短文" },
  { destination: "grammar", title: "练 1 节语法课", meta: "51 课 · 规则 + 刷题", tag: "语法" },
  { destination: "skills", title: "听读写综合", meta: "阅读 · 完形 · 词形 · 写作", tag: "综合" },
];

export default function StudyCheckinStrip({
  active,
  revision,
  onStart,
  onOpenCollection,
}: {
  active: boolean;
  revision: number;
  onStart: (destination: StudyDestination) => void;
  onOpenCollection: () => void;
}) {
  const [summary, setSummary] = useState<StudyRhythmSummary | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    if (!active) return;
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
  }, [active, revision]);

  if (!active) return null;

  return (
    <div className="today-hub-extras">
      {!failed && summary && (
        <section className="goal-panel checkin-strip" aria-label="本周学习打卡">
          <div className="checkin-header">
            <div>
              <p className="eyebrow">持续打卡</p>
              <h2>
                {summary.todayActive
                  ? summary.currentStreak >= 2
                    ? `今日已打卡 · 已连学 ${summary.currentStreak} 天`
                    : "今日已点亮 ✓"
                  : summary.currentStreak > 0
                    ? `今天练 1 步，续上第 ${summary.currentStreak + 1} 天`
                    : "今天练 1 步，点亮本周打卡灯"}
              </h2>
            </div>
            <button
              type="button"
              className="text-button checkin-album-link"
              onClick={onOpenCollection}
            >
              图鉴 {summary.unlockedCount}/{summary.totalCards} →
            </button>
          </div>
          <ol className="checkin-week" aria-label="本周七天打卡记录">
            {summary.weekDays.map((day) => (
              <li
                key={day.date}
                className={`${day.active ? "is-active" : ""}${day.isToday ? " is-today" : ""}${day.future ? " is-future" : ""}`}
                aria-label={`周${day.label}${day.isToday ? "（今天）" : ""}：${day.active ? "已打卡" : day.future ? "未到" : "未打卡"}`}
              >
                <span className="checkin-dot" aria-hidden="true">
                  {day.active ? "✓" : day.isToday ? "今" : ""}
                </span>
                <small>{day.label}</small>
              </li>
            ))}
          </ol>
          <p className="checkin-stats">
            本周已学 <strong>{summary.weekActiveCount} / {summary.weekTarget}</strong> 天 · 累计{" "}
            <strong>{summary.totalActiveDays}</strong> 天（漏一天不清零累计）
          </p>
          {summary.nextCard ? (
            <div className="checkin-next-card">
              <div className="checkin-next-copy">
                <span className="checkin-next-tag">下一张收集卡</span>
                <strong>【{summary.nextCard.title}】</strong>
                <small>{summary.nextCard.hint}</small>
              </div>
              <button
                type="button"
                className="secondary checkin-next-go"
                onClick={() => onStart(summary.nextCard!.destination)}
              >
                去解锁
              </button>
            </div>
          ) : (
            <p className="checkin-all-done">
              ✦ 10/10 张成就图鉴卡已全部点亮，按到期节奏稳步复测巩固吧！
            </p>
          )}
        </section>
      )}

      <section className="goal-panel quick-modules" aria-label="今天还能练">
        <div className="quick-modules-head">
          <h2>不止听力 · 随时换口味</h2>
          <small>每项 3–5 分钟，直接开练</small>
        </div>
        <div className="quick-modules-grid">
          {quickModules.map((item) => (
            <button
              key={item.destination}
              type="button"
              className="quick-module-btn"
              onClick={() => onStart(item.destination)}
            >
              <span className="quick-module-tag">{item.tag}</span>
              <strong>{item.title}</strong>
              <small>{item.meta}</small>
            </button>
          ))}
        </div>
      </section>
    </div>
  );
}
