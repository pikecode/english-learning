"use client";
import { useEffect, useRef, useState } from "react";
import { learningGrowth } from "../modules/learning/growth";
import {
  computeStudyRank,
  computeStudyRhythm,
} from "../modules/learning/study-rhythm";
import { localOwner } from "../modules/storage/identity";
import { playUnlockFanfare } from "../modules/client/sound-fx";
import StudyIcon, { type StudyIconName } from "./study-icons";

interface SeenCelebrationState {
  level: number;
  unlockedIds: string[];
  clearedDay: string | null;
}

interface CelebrationEvent {
  id: string;
  kind: "level" | "badge" | "daily";
  icon: StudyIconName;
  eyebrow: string;
  title: string;
  detail: string;
}

function seenStorageKey(owner: string): string {
  return `english-celebration-seen-v1:${owner || "guest"}`;
}

function readSeen(raw: string | null): SeenCelebrationState | null {
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw);
    if (
      parsed &&
      typeof parsed.level === "number" &&
      Array.isArray(parsed.unlockedIds)
    ) {
      return {
        level: parsed.level,
        unlockedIds: parsed.unlockedIds.filter((x: unknown): x is string => typeof x === "string"),
        clearedDay: typeof parsed.clearedDay === "string" ? parsed.clearedDay : null,
      };
    }
  } catch {
    /* ignore malformed UI-only cache */
  }
  return null;
}

export default function CelebrationToast({
  onOpenCollection,
}: {
  onOpenCollection?: () => void;
}) {
  const [queue, setQueue] = useState<CelebrationEvent[]>([]);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    const evaluate = (initial: boolean) => {
      try {
        const owner = localOwner();
        const now = Date.now();
        const growth = learningGrowth(localStorage, now);
        const rank = computeStudyRank(growth.total);
        const rhythm = computeStudyRhythm(localStorage, now);
        const unlockedIds = rhythm.cards.filter((c) => c.unlocked).map((c) => c.id);
        const allClearedToday =
          rhythm.dailyQuestsCompleted === rhythm.dailyQuestsTotal &&
          rhythm.dailyQuestsTotal > 0;
        const clearedDay = allClearedToday ? rhythm.todayDate : null;

        const key = seenStorageKey(owner);
        const prev = readSeen(localStorage.getItem(key));
        const nextSeen: SeenCelebrationState = {
          level: rank.level,
          unlockedIds,
          clearedDay: clearedDay ?? prev?.clearedDay ?? null,
        };

        // First load for this owner: silently record baseline without firing historical toasts
        if (!prev || initial) {
          localStorage.setItem(key, JSON.stringify(nextSeen));
          return;
        }

        const fresh: CelebrationEvent[] = [];
        if (rank.level > prev.level) {
          fresh.push({
            id: `level-${rank.level}-${now}`,
            kind: "level",
            icon: "trophy",
            eyebrow: "段位升级",
            title: `晋升 Lv.${rank.level} · ${rank.title}`,
            detail: rank.nextFloor
              ? `已累计 ${growth.total} 成长点，继续向 Lv.${rank.level + 1} 冲刺！`
              : `已累计 ${growth.total} 成长点，荣登最高段位！`,
          });
        }

        const prevSet = new Set(prev.unlockedIds);
        const newlyUnlocked = rhythm.cards.filter(
          (c) => c.unlocked && !prevSet.has(c.id),
        );
        for (const card of newlyUnlocked.slice(0, 2)) {
          fresh.push({
            id: `badge-${card.id}-${now}`,
            kind: "badge",
            icon: "star",
            eyebrow: "解锁新徽章",
            title: `【${card.title}】已点亮`,
            detail: card.summary,
          });
        }

        if (allClearedToday && prev.clearedDay !== rhythm.todayDate) {
          fresh.push({
            id: `daily-${rhythm.todayDate}-${now}`,
            kind: "daily",
            icon: "flame",
            eyebrow: "今日通关",
            title: "今日 3 步闯关全部完成！",
            detail: `本周已打卡 ${rhythm.weekActiveCount}/${rhythm.weekTarget} 天，干得漂亮！`,
          });
        }

        localStorage.setItem(key, JSON.stringify(nextSeen));

        if (fresh.length > 0) {
          playUnlockFanfare();
          setQueue((current) => [...current, ...fresh].slice(-4));
        }
      } catch {
        /* Never block learning if storage is corrupted or unavailable */
      }
    };

    evaluate(true);
    const onChange = () => evaluate(false);
    window.addEventListener("english-learning-change", onChange);
    return () => {
      window.removeEventListener("english-learning-change", onChange);
    };
  }, []);

  const active = queue[0] ?? null;

  useEffect(() => {
    if (timerRef.current) clearTimeout(timerRef.current);
    if (!active) return;
    timerRef.current = setTimeout(() => {
      setQueue((current) => current.slice(1));
    }, 6000);
    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, [active]);

  if (!active) return null;

  return (
    <div className="celebration-toast-wrap" role="status" aria-live="polite">
      <div className={`celebration-toast is-${active.kind}`}>
        <span className="celebration-toast-icon" aria-hidden="true">
          <StudyIcon name={active.icon} size={22} filled={active.icon === "star"} />
        </span>
        <div className="celebration-toast-copy">
          <small>{active.eyebrow}</small>
          <strong>{active.title}</strong>
          <p>{active.detail}</p>
        </div>
        <div className="celebration-toast-actions">
          {onOpenCollection && (
            <button
              type="button"
              className="celebration-link-btn"
              onClick={() => {
                setQueue((current) => current.slice(1));
                onOpenCollection();
              }}
            >
              看徽章
            </button>
          )}
          <button
            type="button"
            className="celebration-ok-btn"
            onClick={() => setQueue((current) => current.slice(1))}
          >
            太棒了
          </button>
        </div>
      </div>
    </div>
  );
}
