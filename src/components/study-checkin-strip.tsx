"use client";
import { useEffect, useState } from "react";
import {
  computeStudyRhythm,
  type StudyDestination,
  type StudyRhythmSummary,
} from "../modules/learning/study-rhythm";
import { learningRouteKey, readLearningRoute } from "../modules/learning/learning-route";
import { localOwner } from "../modules/storage/identity";
import StudyIcon, { type StudyIconName } from "./study-icons";

const microGames: {
  destination: StudyDestination;
  title: string;
  count: string;
  icon: StudyIconName;
}[] = [
  { destination: "word-forge", title: "词形拼装工坊", count: "100词 · 趣味闯关", icon: "word-form" },
  { destination: "notice-inspector", title: "校园情报核对官", count: "4案 · 听力抓漏", icon: "course" },
];

const quickModules: {
  destination: StudyDestination;
  title: string;
  count: string;
  icon: StudyIconName;
}[] = [
  { destination: "words", title: "背 5 个词卡", count: "1,619词", icon: "words" },
  { destination: "word-form", title: "词形转换", count: "100题", icon: "word-form" },
  { destination: "sentences", title: "整句改写", count: "40题", icon: "sentences" },
  { destination: "grammar", title: "练 1 节语法课", count: "51课", icon: "grammar" },
  { destination: "passages", title: "听读一篇短文", count: "36篇", icon: "passages" },
  { destination: "mini-mock", title: "15 分钟小模考", count: "3档闯关", icon: "mini-mock" },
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
  const [isCustomRoute, setIsCustomRoute] = useState(false);

  useEffect(() => {
    if (!active) return;
    const refresh = () => {
      try {
        const owner = localOwner();
        const route = readLearningRoute(localStorage.getItem(learningRouteKey(owner)));
        setIsCustomRoute(route.focus !== "notice-time");
        setSummary(computeStudyRhythm(localStorage, Date.now()));
      } catch {
        setSummary(null);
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
      {isCustomRoute && summary && (
        <section className="compact-rhythm-bar" aria-label="本周学习打卡">
          <div>
            <strong>
              {summary.todayActive
                ? `今日已点亮 · 闯关 ${summary.dailyQuestsCompleted}/${summary.dailyQuestsTotal}`
                : `今日闯关任务（${summary.dailyQuestsCompleted} / ${summary.dailyQuestsTotal}）`}
            </strong>
            <small>
              本周 {summary.weekActiveCount}/{summary.weekTarget} 天 · 累计 {summary.totalActiveDays} 天
            </small>
          </div>
          <button
            type="button"
            className="text-button checkin-album-link"
            onClick={onOpenCollection}
          >
            图鉴 {summary.unlockedCount}/{summary.totalCards} →
          </button>
        </section>
      )}

      <section className="quick-shelf" aria-label="今天还能练">
        <div className="quick-shelf-head">
          <h2>自选换题</h2>
          <button
            type="button"
            className="text-button"
            onClick={() => onStart("skills")}
          >
            阅读/完形/写作 →
          </button>
        </div>
        <div className="microgame-shelf-grid" aria-label="趣味情景微玩法">
          {microGames.map((item) => (
            <button
              key={item.destination}
              type="button"
              className="quick-tile is-game"
              onClick={() => onStart(item.destination)}
            >
              <span className="quick-tile-icon is-game">
                <StudyIcon name={item.icon} size={17} />
              </span>
              <span className="quick-tile-copy">
                <strong>{item.title}</strong>
                <small>{item.count}</small>
              </span>
            </button>
          ))}
        </div>
        <div className="quick-shelf-grid">
          {quickModules.map((item) => (
            <button
              key={item.destination}
              type="button"
              className="quick-tile"
              onClick={() => onStart(item.destination)}
            >
              <span className="quick-tile-icon">
                <StudyIcon name={item.icon} size={17} />
              </span>
              <span className="quick-tile-copy">
                <strong>{item.title}</strong>
                <small>{item.count}</small>
              </span>
            </button>
          ))}
        </div>
      </section>
    </div>
  );
}
