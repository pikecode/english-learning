"use client";
import { useEffect, useRef, useState } from "react";
import { readCommittedGrowth } from "../modules/storage/growth-reader";
import { localOwner } from "../modules/storage/identity";
import type { learningGrowth } from "../modules/learning/growth";
import {
  computeStudyRank,
  computeStudyRhythm,
  type StudyDestination,
  type StudyRhythmSummary,
} from "../modules/learning/study-rhythm";
import {
  bankFoundationProgress,
  readWordBank,
  wordBankKey,
} from "../modules/learning/word-bank-meta";
import StudyIcon from "./study-icons";

export default function GrowthProgress({
  compact = false,
  receipt = false,
  chip = false,
  onOpenRank,
  onOpenCollection,
  onStartMiniMock,
  onStartDestination,
}: {
  compact?: boolean;
  receipt?: boolean;
  chip?: boolean;
  onOpenRank?: () => void;
  onOpenCollection?: () => void;
  onStartMiniMock?: () => void;
  onStartDestination?: (destination: StudyDestination) => void;
}) {
  const [value, setValue] = useState<ReturnType<typeof learningGrowth> | null>(null);
  const [failed, setFailed] = useState(false);
  const [rhythm, setRhythm] = useState<StudyRhythmSummary | null>(null);
  const [foundation, setFoundation] = useState<{ started: number; total: number } | null>(null);
  const request = useRef(0);

  useEffect(() => {
    let alive = true;
    let controller: AbortController | null = null;
    const refresh = () => {
      const id = ++request.current;
      controller?.abort();
      controller = new AbortController();
      const current = controller;
      let owner: string;
      try {
        owner = localOwner();
      } catch {
        setValue(null);
        setRhythm(null);
        setFoundation(null);
        setFailed(true);
        return;
      }
      setValue(null);
      setFailed(false);
      const timer = setTimeout(() => current.abort(), 5000);
      const active = () => alive && request.current === id && localOwner() === owner;
      void readCommittedGrowth(owner, Date.now(), active, current.signal)
        .then((nextValue) => {
          if (!active()) return;
          setValue(nextValue);
          try {
            setRhythm(computeStudyRhythm(localStorage, Date.now()));
          } catch {
            setRhythm(null);
          }
          try {
            const bank = readWordBank(localStorage.getItem(wordBankKey));
            setFoundation(bank ? bankFoundationProgress(bank) : null);
          } catch {
            setFoundation(null);
          }
          setFailed(false);
        })
        .catch(() => {
          if (alive && request.current === id) {
            setValue(null);
            setRhythm(null);
            setFoundation(null);
            setFailed(true);
          }
        })
        .finally(() => clearTimeout(timer));
    };
    refresh();
    const timer = setInterval(refresh, 60000);
    window.addEventListener("storage", refresh);
    window.addEventListener("english-learning-change", refresh);
    window.addEventListener("focus", refresh);
    return () => {
      alive = false;
      request.current++;
      controller?.abort();
      clearInterval(timer);
      window.removeEventListener("storage", refresh);
      window.removeEventListener("english-learning-change", refresh);
      window.removeEventListener("focus", refresh);
    };
  }, []);

  if (chip) {
    const rank = value ? computeStudyRank(value.total) : null;
    return (
      <section
        className="growth-chip rank-chip"
        aria-label="我的成长记录"
        title="成长段位与点数记录努力，不代表掌握程度"
      >
        {failed ? (
          <span role="alert" className="chip-state">暂不可核对</span>
        ) : !value || !rank ? (
          <span role="status" className="chip-state">核对成长记录…</span>
        ) : (
          <button type="button" className="rank-pill-btn" onClick={onOpenRank}>
            <span className="rank-badge-num">Lv.{rank.level}</span>
            <span className="rank-pill-copy">
              <strong>{rank.title}</strong>
              <small>
                {value.total} 点
                {rank.nextFloor ? ` · 距升级差 ${rank.remainingToNext}` : " · 满级"}
              </small>
            </span>
            {rhythm && rhythm.currentStreak > 0 && (
              <span className="rank-streak-tag">
                <StudyIcon name="flame" size={14} />
                {rhythm.currentStreak}天
              </span>
            )}
          </button>
        )}
      </section>
    );
  }

  if (receipt && compact) {
    return (
      <aside className="growth-receipt growth-receipt-brief" aria-label="本组成长记录">
        {failed ? (
          <p>回答已保存，成长点暂不可核对。</p>
        ) : !value ? (
          <p role="status">正在核对成长点…</p>
        ) : (
          <>
            <p>
              ✦ 累计 <strong>{value.total}</strong> 成长点
              {rhythm
                ? ` · 本周打卡 ${rhythm.weekActiveCount}/${rhythm.weekTarget} 天 · 图鉴 ${rhythm.unlockedCount}/${rhythm.totalCards}`
                : ""}
            </p>
            {rhythm?.nextCard && (
              <small>
                下一张图鉴卡【{rhythm.nextCard.title}】：{rhythm.nextCard.hint}
              </small>
            )}
            <details>
              <summary>奖励说明</summary>
              <small>
                这是累计点数，不是本次新增。相同目标同日尝试2点、核对通过最多3点；重复不叠加，求助不扣点。成长点不代表掌握。
              </small>
            </details>
          </>
        )}
      </aside>
    );
  }

  if (receipt) {
    return (
      <aside className="growth-receipt" aria-label="本组成长记录">
        {failed ? (
          <p>本组练习已保存，成长点暂时无法核对；原记录保留。</p>
        ) : !value ? (
          <p role="status">本组已保存，正在核对成长点…</p>
        ) : (
          <>
            <span className="reward-seal" aria-hidden="true">✓</span>
            <p className="reward-title">
              {rhythm?.todayActive
                ? `今日打卡已点亮（本周 ${rhythm.weekActiveCount}/${rhythm.weekTarget} 天）`
                : "这一小步，留下来了"}
            </p>
            <p className="reward-points">
              累计 <strong>{value.total}</strong> 成长点
              {rhythm ? ` · 图鉴卡 ${rhythm.unlockedCount}/${rhythm.totalCards} 张` : ""}
            </p>
            {rhythm?.nextCard && (
              <p className="reward-next-hint">
                下一张收集卡【{rhythm.nextCard.title}】：{rhythm.nextCard.hint}
              </p>
            )}
            <details>
              <summary>成长点说明</summary>
              <small>
                本组已保存。相同目标同日尝试 2 点、全部核对通过最多 3 点；累计点数不代表本次新增，重复不叠加，求助不扣点，也不代替长期掌握。
              </small>
            </details>
          </>
        )}
      </aside>
    );
  }

  // Achievement Hero Card on "我的进步" (compact=true) or full view
  const rank = value ? computeStudyRank(value.total) : null;
  const weekPct = rhythm
    ? Math.min(100, Math.round((rhythm.weekActiveCount / rhythm.weekTarget) * 100))
    : 0;
  const foundationStarted = foundation?.started ?? 0;
  const foundationTotal = foundation?.total ?? 524;
  const foundationPct = Math.min(
    100,
    Math.round((foundationStarted / Math.max(1, foundationTotal)) * 100),
  );
  const earnedStars = rhythm
    ? rhythm.stageLadder.reduce((sum, item) => sum + item.stars, 0)
    : 0;

  return (
    <section
      className={`progress-hero-card growth-progress ${compact ? "growth-compact" : ""}`}
      aria-label="我的成长记录"
    >
      {failed ? (
        <p role="alert">成长记录暂时无法核对，原始数据未修改；恢复读取后再显示点数。</p>
      ) : !value || !rank ? (
        <p role="status">正在核对已保存的成长记录…</p>
      ) : (
        <>
          <div className="progress-hero-top">
            <div className="progress-rank-emblem" aria-hidden="true">
              <StudyIcon name="trophy" size={24} />
              <span>Lv.{rank.level}</span>
            </div>
            <div className="progress-hero-identity">
              <div className="progress-hero-title-row">
                <h2>{rank.title}</h2>
                {rhythm && (
                  <span
                    className={`progress-streak-badge${rhythm.todayActive ? " is-lit" : ""}`}
                  >
                    <StudyIcon name="flame" size={13} />
                    {rhythm.currentStreak > 0
                      ? `连学 ${rhythm.currentStreak} 天`
                      : rhythm.todayActive
                        ? "今日已打卡"
                        : "今日待点亮"}
                  </span>
                )}
              </div>
              <p className="growth-total">
                <strong>{value.total}</strong> 成长点
                <span>
                  {rhythm
                    ? ` · ${rhythm.unlockedCount}/${rhythm.totalCards} 枚徽章 · ${earnedStars}/9 颗关星`
                    : ` · ${value.earned} 个过程成就`}
                </span>
              </p>
            </div>
          </div>

          <div className="progress-xp-block">
            <div className="rank-xp-track" aria-hidden="true">
              <div
                className="rank-xp-fill"
                style={{ width: `${Math.max(rank.progressPercent, value.total > 0 ? 8 : 0)}%` }}
              />
            </div>
            <div className="progress-xp-foot">
              <span>
                {rank.nextFloor
                  ? `再攒 ${rank.remainingToNext} 点升至 Lv.${rank.level + 1}`
                  : "已达最高段位 Lv.8 中考冲刺王！"}
              </span>
              <strong>{rank.progressPercent}%</strong>
            </div>
          </div>

          {rhythm && (
            <div className="progress-kpi-grid" aria-label="核心成长数据">
              <div className="progress-kpi-tile">
                <div className="progress-kpi-head">
                  <span>本周打卡</span>
                  <strong>
                    {rhythm.weekActiveCount}/{rhythm.weekTarget} 天
                  </strong>
                </div>
                <div className="mini-bar-track" aria-hidden="true">
                  <div className="mini-bar-fill is-amber" style={{ width: `${weekPct}%` }} />
                </div>
                <div className="mini-week-dots" aria-hidden="true">
                  {rhythm.weekDays.map((d) => (
                    <span
                      key={d.date}
                      className={`${d.active ? "is-active" : ""}${d.isToday ? " is-today" : ""}`}
                      title={`周${d.label}`}
                    />
                  ))}
                </div>
              </div>

              <div className="progress-kpi-tile">
                <div className="progress-kpi-head">
                  <span>524 基础词</span>
                  <strong>
                    {foundationStarted}/{foundationTotal}
                  </strong>
                </div>
                <div className="mini-bar-track" aria-hidden="true">
                  <div
                    className="mini-bar-fill is-teal"
                    style={{
                      width: `${foundationStarted > 0 ? Math.max(6, foundationPct) : 0}%`,
                    }}
                  />
                </div>
                <small>已覆盖 {foundationPct}% 基础核心词</small>
              </div>

              <div className="progress-kpi-tile">
                <div className="progress-kpi-head">
                  <span>累计坚持</span>
                  <strong>{rhythm.totalActiveDays} 天</strong>
                </div>
                <small>
                  今日闯关 {rhythm.dailyQuestsCompleted}/{rhythm.dailyQuestsTotal} 步
                </small>
              </div>

              <button
                type="button"
                className="progress-kpi-tile is-interactive"
                onClick={onOpenCollection}
              >
                <div className="progress-kpi-head">
                  <span>成就徽章</span>
                  <strong>
                    {rhythm.unlockedCount}/{rhythm.totalCards} 枚
                  </strong>
                </div>
                <small className="kpi-link-hint">查看徽章图鉴 →</small>
              </button>
            </div>
          )}

          {rhythm && (
            <div className="progress-stage-strip">
              <div className="progress-stage-strip-head">
                <span>三档闯关星级</span>
                <button
                  type="button"
                  className="text-button"
                  onClick={onStartMiniMock}
                >
                  去冲星 →
                </button>
              </div>
              <div className="quest-stage-track">
                {rhythm.stageLadder.map((stage, idx) => (
                  <button
                    key={stage.id}
                    type="button"
                    className={`stage-step-btn${idx === rhythm.activeStageIndex ? " is-current" : ""}${stage.cleared ? " is-cleared" : ""}`}
                    onClick={onStartMiniMock}
                  >
                    <span className="stage-step-label">{stage.label}</span>
                    <span className="stage-step-stars" aria-label={`${stage.stars} 颗星`}>
                      {[0, 1, 2].map((s) => (
                        <span key={s} className={s < stage.stars ? "is-lit" : ""}>
                          <StudyIcon name="star" size={13} filled={s < stage.stars} />
                        </span>
                      ))}
                    </span>
                  </button>
                ))}
              </div>
            </div>
          )}

          {rhythm?.nextCard && (
            <div className="progress-milestone-nudge">
              <span className="milestone-icon" aria-hidden="true">
                <StudyIcon name="compass" size={18} />
              </span>
              <div className="milestone-copy">
                <strong>下一枚可解锁：【{rhythm.nextCard.title}】</strong>
                <small>{rhythm.nextCard.hint}</small>
              </div>
              {onStartDestination && (
                <button
                  type="button"
                  className="hero-quest-go is-primary"
                  onClick={() => onStartDestination(rhythm.nextCard!.destination)}
                >
                  去解锁
                </button>
              )}
            </div>
          )}

          <details className="hero-rule-note">
            <summary>
              {compact ? "查看段位与成长点规则" : "点数怎么来的，接下来能做到什么"}
            </summary>
            <ul>
              <li>词卡起步与首次检查：{value.wordPoints} 点（每词起步 2 点，首次检查再 1 点）。</li>
              <li>短文已保存阶段：{value.passagePoints} 点（每句听读、跟读、回忆各首次 2 点；换词 2 点）。</li>
              <li>题目与任务：{value.activityPoints} 点（同目标同日尝试 2 点，核对通过最多 3 点，求助不扣点）。</li>
            </ul>
            <small>
              规则 growth-v1：按本机/账号真实学习记录复算，求助不扣点、重复不叠加。成长点记录努力，不代表长期掌握或中考分数。
            </small>
          </details>
        </>
      )}
    </section>
  );
}
