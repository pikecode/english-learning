"use client";
import { useEffect, useState } from "react";
import { learningSummary } from "../modules/learning/summary";
export default function LearningOverview({ active }: { active: boolean }) {
  const [summary, setSummary] = useState<ReturnType<
    typeof learningSummary
  > | null>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    if (!active) return;
    const refresh = () => {
      try { setSummary(learningSummary(localStorage, Date.now())); setFailed(false); }
      catch { setFailed(true); }
    };
    refresh();
    window.addEventListener("storage", refresh);
    window.addEventListener("english-learning-change", refresh);
    return () => { window.removeEventListener("storage", refresh); window.removeEventListener("english-learning-change", refresh); };
  }, [active]);
  if (failed) return <p role="alert">学习足迹暂时无法读取，原始记录未修改。请先导出备份核对，修复后会重新读取。</p>;
  if (!summary) return null;
  return (
    <section className="goal-panel">
      <h2>我的学习足迹</h2>
      <div className="metrics">
        <div>
          <strong>{summary.coursesStarted}</strong>
          <span>已开始短文</span>
        </div>
        <div>
          <strong>{summary.independentSentences}</strong>
          <span>自评独立背出句数</span>
        </div>
        <div>
          <strong>{summary.skillsCompleted}</strong>
          <span>综合训练记录</span>
        </div>
        <div>
          <strong>{summary.learningDays}</strong>
          <span>有记录的学习日</span>
        </div>
      </div>
      <p>另有 {summary.wordCardsStarted} 个词留下词卡学习记录。</p>
      <h3 className="review-history-title">近七天</h3>
      <div className="week-days">
        {summary.week.map((day) => (
          <div key={day.label} className={day.active ? "active-day" : ""}>
            <span>{day.label}</span>
            <strong aria-label={day.active ? "有学习记录" : "暂无记录"}>
              {day.active ? "✓" : "·"}
            </strong>
          </div>
        ))}
      </div>
      <h3 className="review-history-title">最近学了什么</h3>
      {summary.events.length ? (
        <ul className="unified-history">
          {summary.events.slice(0, 8).map((event) => (
            <li key={event.id}>
              <strong>{event.title}</strong>
              <span>
                {event.detail} ·{" "}
                {new Date(event.at).toLocaleDateString("zh-CN")}
              </span>
            </li>
          ))}
        </ul>
      ) : (
        <p>听读、复习和能力训练的记录都会汇集到这里。</p>
      )}
      <small>按当前保留的学习证据统计，学习日按上海时间；词卡检查仅保留近期两次，背诵采用自评。</small>
    </section>
  );
}
