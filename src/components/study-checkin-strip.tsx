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
  { destination: "words", title: "背 5 个词卡", meta: "1,619 词 · 524 基础词优先", tag: "词汇" },
  { destination: "word-form", title: "词形转换", meta: "100 题 · 中考高频送分", tag: "提分" },
  { destination: "sentences", title: "整句改写", meta: "40 题 · 20 类必考句型", tag: "提分" },
  { destination: "grammar", title: "练 1 节语法课", meta: "51 课 · 规则 + 刷题", tag: "语法" },
  { destination: "passages", title: "听读一篇短文", meta: "36 篇 · 听读跟读换词", tag: "短文" },
  { destination: "mini-mock", title: "15 分钟小模考", meta: "初一→初三三档闯关", tag: "测验" },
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
          <div className="daily-quest-box" aria-label="今日三步闯关任务">
            <div className="daily-quest-head">
              <strong>
                {summary.dailyQuestsCompleted === summary.dailyQuestsTotal
                  ? "今日 3/3 闯关全部通关 ✓"
                  : `今日闯关任务（${summary.dailyQuestsCompleted} / ${summary.dailyQuestsTotal}）`}
              </strong>
              <small>按自己顺序练，不锁死</small>
            </div>
            <ol className="daily-quest-list">
              {summary.dailyQuests.map((quest) => (
                <li key={quest.id} className={quest.done ? "is-done" : ""}>
                  <button
                    type="button"
                    className="daily-quest-btn"
                    onClick={() => onStart(quest.destination)}
                  >
                    <span className="daily-quest-step" aria-hidden="true">
                      {quest.done ? "✓" : quest.step}
                    </span>
                    <span className="daily-quest-copy">
                      <strong>{quest.title}</strong>
                      <small>{quest.detail}</small>
                    </span>
                    <span className="daily-quest-status">
                      {quest.done ? "已通关" : "去闯关 →"}
                    </span>
                  </button>
                </li>
              ))}
            </ol>
          </div>
          <div className="stage-ladder-box" aria-label="初三保底三档关卡">
            <div className="stage-ladder-head">
              <strong>阶段闯关星级</strong>
              <button
                type="button"
                className="text-button stage-ladder-go"
                onClick={() => onStart("mini-mock")}
              >
                去测验冲星 →
              </button>
            </div>
            <div className="stage-ladder-grid">
              {summary.stageLadder.map((stage) => (
                <button
                  key={stage.id}
                  type="button"
                  className={`stage-pill${stage.cleared ? " is-cleared" : ""}`}
                  onClick={() => onStart("mini-mock")}
                >
                  <span>{stage.label}</span>
                  <strong aria-label={`${stage.stars} 颗星`}>
                    {"★".repeat(stage.stars)}
                    {"☆".repeat(3 - stage.stars)}
                  </strong>
                  <small>
                    {stage.bestScore !== null ? `最高 ${stage.bestScore}/${stage.total}` : "待挑战"}
                  </small>
                </button>
              ))}
            </div>
          </div>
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
        <button
          type="button"
          className="text-button quick-more-skills"
          onClick={() => onStart("skills")}
        >
          更多听读写综合（阅读 · 完形 · 简答 · 写作）→
        </button>
      </section>
    </div>
  );
}
