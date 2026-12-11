"use client";
import { useEffect, useState } from "react";
import {
  computeStudyRhythm,
  type StudyRhythmSummary,
} from "../modules/learning/study-rhythm";
import {
  weakReviewSummary,
  type WeakReviewSummary,
} from "../modules/learning/weak-review";
import {
  bankFoundationProgress,
  bankProgressMeta,
  readWordBank,
  wordBankKey,
} from "../modules/learning/word-bank-meta";
import {
  miniMockStorageKey,
  mockLevels,
  readMiniMockHistory,
  type MiniMockRecord,
} from "../modules/learning/mini-mock";
import { localOwner } from "../modules/storage/identity";

interface ReportData {
  rhythm: StudyRhythmSummary;
  weak: WeakReviewSummary;
  foundationStarted: number;
  foundationTotal: number;
  wordsStarted: number;
  wordsTotal: number;
  wordsConsolidated: number;
  latestMock: MiniMockRecord | null;
}

export default function WeeklyParentReport({
  active,
  revision,
  onStartMiniMock,
}: {
  active: boolean;
  revision: number;
  onStartMiniMock: () => void;
}) {
  const [data, setData] = useState<ReportData | null>(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!active) return;
    const refresh = () => {
      try {
        const now = Date.now();
        const rhythm = computeStudyRhythm(localStorage, now);
        const weak = weakReviewSummary(localStorage, now);
        const bank = readWordBank(localStorage.getItem(wordBankKey));
        if (!bank) throw new Error("wordbank unreadable");
        const foundation = bankFoundationProgress(bank);
        const stats = bankProgressMeta(bank, now);
        const mocks = readMiniMockHistory(
          localStorage.getItem(miniMockStorageKey(localOwner())),
        );
        setData({
          rhythm,
          weak,
          foundationStarted: foundation.started,
          foundationTotal: foundation.total,
          wordsStarted: stats.started,
          wordsTotal: stats.total,
          wordsConsolidated: stats.consolidated,
          latestMock: mocks.at(-1) ?? null,
        });
      } catch {
        setData(null);
      }
    };
    refresh();
    window.addEventListener("storage", refresh);
    window.addEventListener("english-learning-change", refresh);
    return () => {
      window.removeEventListener("storage", refresh);
      window.removeEventListener("english-learning-change", refresh);
    };
  }, [active, revision]);

  if (!active || !data) return null;

  const priorities: string[] = [];
  if (data.foundationStarted < data.foundationTotal) {
    priorities.push(
      `优先推进 524 基础词卡（当前已认 ${data.foundationStarted}/${data.foundationTotal}，建议每天 10–15 词）`,
    );
  }
  if (data.weak.dueWords > 0 || data.weak.weakWords > 0) {
    priorities.push(
      `巩固到期/薄弱词卡（到期 ${data.weak.dueWords} 个，待巩固 ${data.weak.weakWords} 个）`,
    );
  }
  for (const item of data.weak.grammarItems.slice(0, 2)) {
    priorities.push(`复习语法微课《${item.title}》${item.due ? "（已到期）" : "（上次借助帮助或未满分）"}`);
  }
  for (const group of data.weak.skillGroups.slice(0, 1)) {
    priorities.push(`巩固${group.label}（待重练 ${group.count} 题）`);
  }
  if (data.weak.weakSentences > 0) {
    priorities.push(`重练整句改写（待巩固 ${data.weak.weakSentences} 题）`);
  }
  if (!priorities.length) {
    priorities.push("继续按每日 20 分钟节奏做词形转换、句型改写与阶段小模考巩固");
  }

  const latestMockLabel = data.latestMock
    ? `${mockLevels.find((l) => l.id === data.latestMock!.levelId)?.title ?? "阶段小模考"} ${data.latestMock.score}/${data.latestMock.total} 题`
    : "尚未测验";

  function copySummary() {
    if (!data) return;
    const lines = [
      `【知英语 · 本周学习简报（${data.rhythm.todayDate}）】`,
      `- 打卡节奏：本周已学 ${data.rhythm.weekActiveCount}/${data.rhythm.weekTarget} 天，累计 ${data.rhythm.totalActiveDays} 天，当前连学 ${data.rhythm.currentStreak} 天`,
      `- 基础词汇：已认 ${data.foundationStarted}/${data.foundationTotal} 基础词（总词库 ${data.wordsStarted}/${data.wordsTotal}，阶段通过 ${data.wordsConsolidated}）`,
      `- 成就图鉴：已点亮 ${data.rhythm.unlockedCount}/${data.rhythm.totalCards} 张收集卡`,
      `- 最近阶段小模考：${latestMockLabel}`,
      `- 下周最优先补的 2 项：`,
      ...priorities.slice(0, 2).map((p, idx) => `  ${idx + 1}. ${p}`),
      `（说明：本简报按本机真实保存记录生成，打卡与图鉴代表参与进度，长期掌握以间隔复测与独立答对为准。）`,
    ].join("\n");
    void navigator.clipboard?.writeText(lines).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    });
  }

  return (
    <section className="goal-panel parent-report" aria-label="本周学习简报">
      <div className="parent-report-head">
        <div>
          <p className="eyebrow">家长 / 自查 · 1 分钟速览</p>
          <h2>本周学习简报</h2>
        </div>
        <button type="button" className="secondary parent-copy-btn" onClick={copySummary}>
          {copied ? "已复制周报 ✓" : "复制文字周报"}
        </button>
      </div>
      <dl className="parent-report-grid">
        <div>
          <dt>本周打卡</dt>
          <dd>{data.rhythm.weekActiveCount} / {data.rhythm.weekTarget} 天</dd>
        </div>
        <div>
          <dt>524 基础词</dt>
          <dd>{data.foundationStarted} / {data.foundationTotal}</dd>
        </div>
        <div>
          <dt>成就图鉴</dt>
          <dd>{data.rhythm.unlockedCount} / {data.rhythm.totalCards} 张</dd>
        </div>
        <div>
          <dt>阶段小模考</dt>
          <dd>{latestMockLabel}</dd>
        </div>
      </dl>
      <div className="parent-report-priorities">
        <strong>下周最优先补的 2 项：</strong>
        <ol>
          {priorities.slice(0, 2).map((item) => (
            <li key={item}>{item}</li>
          ))}
        </ol>
      </div>
      <div className="parent-report-actions">
        <button type="button" className="secondary" onClick={onStartMiniMock}>
          做一次 15 分钟阶段小模考 →
        </button>
      </div>
    </section>
  );
}
