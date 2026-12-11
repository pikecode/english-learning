import {
  lessonMeta,
  passageMeta,
  sentenceTaskMeta,
} from "./catalog-meta";
import { noticeTimeProgress } from "./notice-time-course";
import { readPassageStateStrict } from "./passage-state";
import { readStateStrict } from "./progress";
import {
  readSentenceStateStrict,
  sentenceExpressionKey,
  sentenceMirrorOwnerKey,
} from "./sentence-expression-evidence";
import { readSkillRecordsStrict } from "./skills";
import {
  knownWordIds,
  readWordBank,
  wordBankKey,
} from "./word-bank-meta";
import { learningGrowth } from "./growth";

const shanghaiOffsetMs = 8 * 3600000;
const dayMs = 86400000;
const weekLabels = ["一", "二", "三", "四", "五", "六", "日"] as const;

export type StudyDestination =
  | "words"
  | "passages"
  | "grammar"
  | "skills"
  | "word-form"
  | "sentences"
  | "mini-mock"
  | "course"
  | "word-forge"
  | "notice-inspector";

export interface StudyWeekDay {
  date: string;
  label: string;
  isToday: boolean;
  active: boolean;
  future: boolean;
}

export interface DailyQuestItem {
  id: "quest-words" | "quest-core" | "quest-sense";
  step: number;
  title: string;
  detail: string;
  done: boolean;
  destination: StudyDestination;
}

export interface StageLadderItem {
  id: "grade7" | "grade8" | "grade9";
  label: string;
  goalSummary: string;
  bestScore: number | null;
  total: number;
  stars: 0 | 1 | 2 | 3;
  cleared: boolean;
}

export interface StudyRankInfo {
  level: number;
  title: string;
  points: number;
  currentFloor: number;
  nextFloor: number | null;
  remainingToNext: number;
  progressPercent: number;
}

const rankLadder: readonly { level: number; minPoints: number; title: string }[] = [
  { level: 1, minPoints: 0, title: "启航新手" },
  { level: 2, minPoints: 15, title: "词汇破冰" },
  { level: 3, minPoints: 40, title: "稳步起步" },
  { level: 4, minPoints: 80, title: "基础夯实" },
  { level: 5, minPoints: 140, title: "句型达人" },
  { level: 6, minPoints: 220, title: "听读能手" },
  { level: 7, minPoints: 340, title: "保底通关" },
  { level: 8, minPoints: 500, title: "中考冲刺王" },
];

export function computeStudyRank(points: number): StudyRankInfo {
  const safe = Math.max(0, Math.floor(Number.isFinite(points) ? points : 0));
  let current = rankLadder[0];
  let next: (typeof rankLadder)[number] | null = rankLadder[1];
  for (let i = 0; i < rankLadder.length; i++) {
    if (safe >= rankLadder[i].minPoints) {
      current = rankLadder[i];
      next = rankLadder[i + 1] ?? null;
    }
  }
  const span = next ? next.minPoints - current.minPoints : 1;
  const progressPercent = next
    ? Math.min(100, Math.round(((safe - current.minPoints) / span) * 100))
    : 100;
  return {
    level: current.level,
    title: current.title,
    points: safe,
    currentFloor: current.minPoints,
    nextFloor: next ? next.minPoints : null,
    remainingToNext: next ? Math.max(0, next.minPoints - safe) : 0,
    progressPercent,
  };
}

export interface StudyCard {
  id: string;
  code: string;
  title: string;
  category: string;
  unlocked: boolean;
  independent: boolean;
  stamp: string;
  summary: string;
  hint: string;
  current: number;
  target: number;
  destination: StudyDestination;
}

export interface StudyRhythmSummary {
  todayDate: string;
  todayActive: boolean;
  weekDays: StudyWeekDay[];
  weekActiveCount: number;
  weekTarget: number;
  totalActiveDays: number;
  currentStreak: number;
  rank: StudyRankInfo;
  dailyQuests: DailyQuestItem[];
  dailyQuestsCompleted: number;
  dailyQuestsTotal: number;
  stageLadder: StageLadderItem[];
  activeStageIndex: number;
  noticeCourseDoneToday: boolean;
  cards: StudyCard[];
  unlockedCount: number;
  totalCards: number;
  nextCard: StudyCard | null;
}

export function shanghaiDay(at: number): string {
  return new Date(at + shanghaiOffsetMs).toISOString().slice(0, 10);
}

function addDays(day: string, delta: number): string {
  const base = Date.parse(`${day}T00:00:00Z`);
  return new Date(base + delta * dayMs).toISOString().slice(0, 10);
}

/**
 * Pure read-only aggregator for daily check-in rhythm (Shanghai timezone)
 * and collectible process/milestone cards across all learning modules.
 * Never mutates storage and never equates check-ins/cards with mastery.
 */
export function computeStudyRhythm(
  storage: Pick<Storage, "getItem">,
  now: number,
): StudyRhythmSummary {
  if (!Number.isFinite(now)) throw new Error("打卡时间无效。");

  const owner = storage.getItem("english-local-owner-v1") || "guest";
  const bank = readWordBank(storage.getItem(wordBankKey));
  if (!bank) throw new Error("词卡记录暂时无法读取。");
  const grammar = readStateStrict(storage.getItem("english-learning-v1"));
  const skills = readSkillRecordsStrict(storage.getItem("english-skills-v1"));
  const passages = readPassageStateStrict(storage.getItem("english-passages-v1"));
  const sentences = readSentenceStateStrict(
    storage.getItem(sentenceMirrorOwnerKey) === owner
      ? storage.getItem(sentenceExpressionKey)
      : null,
  );

  const today = shanghaiDay(now);
  const activeDays = new Set<string>();
  const addTimestamp = (at: number) => {
    if (!Number.isFinite(at) || at > now) return;
    activeDays.add(shanghaiDay(at));
  };

  // 1. Word bank days & stats
  let wordsStarted = 0;
  let wordIndependentReview = false;
  let todayWordsDone = false;
  let todayCoreDone = false;
  let todaySenseDone = false;
  for (const day of bank.days) {
    if (day <= today) activeDays.add(day);
    if (day === today) todayWordsDone = true;
  }
  for (const [id, evidence] of Object.entries(bank.entries)) {
    if (!knownWordIds.has(id) || evidence[0] > now) continue;
    wordsStarted++;
    addTimestamp(evidence[0]);
    if (shanghaiDay(evidence[0]) === today) todayWordsDone = true;
    for (const review of evidence[4]) {
      if (review[1] <= now) {
        addTimestamp(review[1]);
        if (shanghaiDay(review[1]) === today) todayWordsDone = true;
        if (review[3] === 1 && review[4] === 0) wordIndependentReview = true;
      }
    }
  }

  // 2. Passage stats
  let passageSteps = 0;
  let passageTransfers = 0;
  for (const meta of passageMeta) {
    const progress = passages[meta.id];
    if (!progress) continue;
    const updatedAt = Date.parse(progress.updatedAt);
    if (!Number.isFinite(updatedAt) || updatedAt > now) continue;
    const sentenceSteps =
      progress.listened.length +
      progress.followed.length +
      Object.keys(progress.recalled).length;
    if (sentenceSteps > 0 || progress.transfer) {
      addTimestamp(updatedAt);
      if (shanghaiDay(updatedAt) === today) todaySenseDone = true;
    }
    passageSteps += sentenceSteps;
    if (progress.transfer) passageTransfers++;
  }

  // 3. Grammar stats
  const knownLessonIds = new Set(lessonMeta.map((l) => l.id));
  let grammarIndependentPerfect = false;
  let grammarAnyAttempt = false;
  for (const attempt of grammar.attempts) {
    const at = Date.parse(attempt.at);
    if (
      attempt.mode === "diagnostic" ||
      !knownLessonIds.has(attempt.lessonId) ||
      !Number.isFinite(at) ||
      at > now
    )
      continue;
    addTimestamp(at);
    if (shanghaiDay(at) === today) todayCoreDone = true;
    grammarAnyAttempt = true;
    if (attempt.correct === attempt.total && !attempt.hinted) {
      grammarIndependentPerfect = true;
    }
  }

  // 4. Skills & notice-time stats
  const skillKinds = new Set<string>();
  for (const record of skills) {
    const at = Date.parse(record.at);
    if (!Number.isFinite(at) || at > now) continue;
    addTimestamp(at);
    if (shanghaiDay(at) === today) {
      if (record.kind === "word-form") todayCoreDone = true;
      else todaySenseDone = true;
    }
    skillKinds.add(record.kind);
  }
  const noticeState = noticeTimeProgress(skills, now);
  const noticeCheck = noticeState.check;
  const noticeCourseDoneToday = Boolean(
    noticeCheck && shanghaiDay(Date.parse(noticeCheck.at)) === today,
  );

  // 5. Sentence expression stats
  const knownSentenceIds = new Set(sentenceTaskMeta.map((t) => t.id));
  let sentenceAttempts = 0;
  let sentenceIndependentMatch = false;
  for (const attempt of sentences.attempts) {
    const at = Date.parse(attempt.at);
    const version = sentences.versions[attempt.versionId];
    if (!version || !knownSentenceIds.has(version.taskId) || !Number.isFinite(at) || at > now)
      continue;
    addTimestamp(at);
    if (shanghaiDay(at) === today) todayCoreDone = true;
    sentenceAttempts++;
    if (attempt.check === "matched" && !attempt.assisted) {
      sentenceIndependentMatch = true;
    }
  }

  // 6. Optional mini-mock stage ladder (read-only, non-fatal if absent)
  const bestByLevel: Record<"grade7" | "grade8" | "grade9", number | null> = {
    grade7: null,
    grade8: null,
    grade9: null,
  };
  try {
    const rawMock = storage.getItem(`english-mini-mock-v1:${owner}`);
    if (rawMock) {
      const parsed = JSON.parse(rawMock);
      if (Array.isArray(parsed)) {
        for (const item of parsed) {
          if (
            item &&
            (item.levelId === "grade7" || item.levelId === "grade8" || item.levelId === "grade9") &&
            typeof item.score === "number"
          ) {
            const key = item.levelId as "grade7" | "grade8" | "grade9";
            bestByLevel[key] =
              bestByLevel[key] === null ? item.score : Math.max(bestByLevel[key]!, item.score);
          }
        }
      }
    }
  } catch {
    /* Non-critical local mock history; ignore malformed cache. */
  }
  const starsFor = (score: number | null): 0 | 1 | 2 | 3 =>
    score === null || score < 5 ? 0 : score >= 8 ? 3 : score >= 7 ? 2 : 1;
  const stageLadder: StageLadderItem[] = [
    {
      id: "grade7",
      label: "初一打底",
      goalSummary: "先拿下 524 基础词、名词代词词形与基础否疑句型，小模考达 8/10 即三星通关",
      bestScore: bestByLevel.grade7,
      total: 10,
      stars: starsFor(bestByLevel.grade7),
      cleared: (bestByLevel.grade7 ?? 0) >= 8,
    },
    {
      id: "grade8",
      label: "初二提分",
      goalSummary: "攻克核心时态、比较级、词性派生与感叹句转换，稳步拉升保底正确率",
      bestScore: bestByLevel.grade8,
      total: 10,
      stars: starsFor(bestByLevel.grade8),
      cleared: (bestByLevel.grade8 ?? 0) >= 8,
    },
    {
      id: "grade9",
      label: "初三保底",
      goalSummary: "通关完成时、被动语态、反意疑问与同义句转换，冲刺上海中考稳拿分线",
      bestScore: bestByLevel.grade9,
      total: 10,
      stars: starsFor(bestByLevel.grade9),
      cleared: (bestByLevel.grade9 ?? 0) >= 8,
    },
  ];
  const activeStageIndex = !stageLadder[0].cleared ? 0 : !stageLadder[1].cleared ? 1 : 2;
  const growth = learningGrowth(storage, now);
  const rank = computeStudyRank(growth.total);

  const dailyQuests: DailyQuestItem[] = [
    {
      id: "quest-words",
      step: 1,
      title: "词汇热身",
      detail: "认读或复习 1 轮基础词卡（5 词 · 约 3 分钟）",
      done: todayWordsDone,
      destination: "words",
    },
    {
      id: "quest-core",
      step: 2,
      title: "必拿分套路",
      detail: "练 1 题词形转换、整句改写或语法（约 5 分钟）",
      done: todayCoreDone,
      destination: "word-form",
    },
    {
      id: "quest-sense",
      step: 3,
      title: noticeCourseDoneToday ? "短文听读" : "听通知，找时间",
      detail: noticeCourseDoneToday
        ? "再听读 1 句场景短文，巩固语感（约 4 分钟）"
        : "听真实英文通知抓时间，或读 1 篇短文（约 5 分钟）",
      done: todaySenseDone,
      destination: noticeCourseDoneToday ? "passages" : "course",
    },
  ];
  const dailyQuestsCompleted = dailyQuests.filter((q) => q.done).length;

  // Compute Monday..Sunday of current Shanghai week
  const todayUtc = Date.parse(`${today}T00:00:00Z`);
  const dayOfWeek = new Date(todayUtc).getUTCDay(); // 0=Sun..6=Sat
  const mondayOffset = dayOfWeek === 0 ? -6 : 1 - dayOfWeek;
  const monday = addDays(today, mondayOffset);
  const weekDays: StudyWeekDay[] = weekLabels.map((label, idx) => {
    const date = addDays(monday, idx);
    return {
      date,
      label,
      isToday: date === today,
      active: activeDays.has(date),
      future: date > today,
    };
  });
  const weekActiveCount = weekDays.filter((d) => d.active).length;

  // Compute current consecutive study streak (alive if today OR yesterday is active)
  const todayActive = activeDays.has(today);
  let currentStreak = 0;
  let cursor = todayActive ? today : addDays(today, -1);
  while (activeDays.has(cursor)) {
    currentStreak++;
    cursor = addDays(cursor, -1);
  }

  const totalActiveDays = activeDays.size;

  const cards: StudyCard[] = [
    {
      id: "notice-detective",
      code: "01",
      title: "时间侦探",
      category: "听力能力课",
      unlocked: Boolean(noticeCheck),
      independent: Boolean(noticeCheck?.correct && !noticeCheck.assisted),
      stamp: noticeCheck
        ? noticeCheck.correct
          ? noticeCheck.assisted
            ? "协助完成"
            : "独立挑战"
          : "参与记录"
        : "待解锁",
      summary: noticeCheck
        ? noticeCheck.correct
          ? noticeCheck.assisted
            ? "借助提示找准了通知时间"
            : "不看文字稿独立听准了时间"
          : "完成了通知时间挑战尝试"
        : "完成一轮「活动改到几点了」通知听力挑战",
      hint: "去完成 1 轮通知时间挑战",
      current: noticeCheck ? 1 : 0,
      target: 1,
      destination: "course",
    },
    {
      id: "word-icebreaker",
      code: "02",
      title: "词汇破冰",
      category: "词卡积累",
      unlocked: wordsStarted >= 5,
      independent: wordsStarted >= 5,
      stamp: wordsStarted >= 5 ? "已解锁" : `${wordsStarted} / 5 词`,
      summary:
        wordsStarted >= 5
          ? `已认读 ${wordsStarted} 个词卡，迈出词汇第一步`
          : `认读 5 个词卡即可点亮这张收集卡`,
      hint: `再认读 ${Math.max(0, 5 - wordsStarted)} 个词卡`,
      current: Math.min(wordsStarted, 5),
      target: 5,
      destination: "words",
    },
    {
      id: "word-thirty",
      code: "03",
      title: "词海启航",
      category: "词卡积累",
      unlocked: wordsStarted >= 30,
      independent: wordsStarted >= 30,
      stamp: wordsStarted >= 30 ? "已解锁" : `${wordsStarted} / 30 词`,
      summary:
        wordsStarted >= 30
          ? `已累计认读 ${wordsStarted} 个中考核心词`
          : "累计认读 30 个词卡，建立稳定词感",
      hint: `再认读 ${Math.max(0, 30 - wordsStarted)} 个词卡`,
      current: Math.min(wordsStarted, 30),
      target: 30,
      destination: "words",
    },
    {
      id: "word-independent",
      code: "04",
      title: "独立记词官",
      category: "词卡复测",
      unlocked: wordIndependentReview,
      independent: wordIndependentReview,
      stamp: wordIndependentReview ? "独立达成" : "待复测",
      summary: wordIndependentReview
        ? "不借助帮助独立通过了词卡复测"
        : "在词卡复习中，不看提示独立答对 1 个词",
      hint: "在词卡复习中独立答对 1 词",
      current: wordIndependentReview ? 1 : 0,
      target: 1,
      destination: "words",
    },
    {
      id: "passage-reader",
      code: "05",
      title: "短文朗读者",
      category: "短文听读",
      unlocked: passageSteps >= 1,
      independent: passageSteps >= 1,
      stamp: passageSteps >= 1 ? "已解锁" : "待开读",
      summary:
        passageSteps >= 1
          ? `已完成 ${passageSteps} 步短文听读/跟读/回忆`
          : "在场景短文中完成第 1 句听读或跟读",
      hint: "去短文听读完成第 1 句",
      current: Math.min(passageSteps, 1),
      target: 1,
      destination: "passages",
    },
    {
      id: "passage-transfer",
      code: "06",
      title: "换词表达者",
      category: "短文应用",
      unlocked: passageTransfers >= 1,
      independent: passageTransfers >= 1,
      stamp: passageTransfers >= 1 ? "已解锁" : "待完成",
      summary:
        passageTransfers >= 1
          ? `已完成 ${passageTransfers} 篇短文的换词表达`
          : "读完 1 篇场景短文并完成换词造句",
      hint: "完成 1 篇短文的换词表达",
      current: Math.min(passageTransfers, 1),
      target: 1,
      destination: "passages",
    },
    {
      id: "grammar-clear",
      code: "07",
      title: "语法通关者",
      category: "语法微课",
      unlocked: grammarIndependentPerfect,
      independent: grammarIndependentPerfect,
      stamp: grammarIndependentPerfect
        ? "独立满分"
        : grammarAnyAttempt
          ? "已尝试"
          : "待挑战",
      summary: grammarIndependentPerfect
        ? "无提示全对通过了语法专项微课"
        : "不看提示、全对通过任意 1 节语法微课",
      hint: "无提示全对通过 1 节语法微课",
      current: grammarIndependentPerfect ? 1 : 0,
      target: 1,
      destination: "grammar",
    },
    {
      id: "skills-explorer",
      code: "08",
      title: "能力多面手",
      category: "听读写综合",
      unlocked: skillKinds.size >= 2,
      independent: skillKinds.size >= 2,
      stamp: skillKinds.size >= 2 ? "已解锁" : `${skillKinds.size} / 2 项`,
      summary:
        skillKinds.size >= 2
          ? `已涉猎 ${skillKinds.size} 类听读写综合训练`
          : "在听记、阅读、完形、词形、简答、写作中练过 2 类",
      hint: `再尝试 ${Math.max(0, 2 - skillKinds.size)} 类综合能力训练`,
      current: Math.min(skillKinds.size, 2),
      target: 2,
      destination: "skills",
    },
    {
      id: "sentence-builder",
      code: "09",
      title: "整句改写师",
      category: "句型表达",
      unlocked: sentenceAttempts >= 1,
      independent: sentenceIndependentMatch,
      stamp: sentenceIndependentMatch
        ? "独立匹配"
        : sentenceAttempts >= 1
          ? "已参与"
          : "待挑战",
      summary: sentenceIndependentMatch
        ? "独立完成整句改写并与参考表达吻合"
        : sentenceAttempts >= 1
          ? "已保存整句改写练习记录"
          : "完成 1 道整句改写练习",
      hint: "去完成 1 道整句改写练习",
      current: Math.min(sentenceAttempts, 1),
      target: 1,
      destination: "sentences",
    },
    {
      id: "weekly-keeper",
      code: "10",
      title: "五天坚持者",
      category: "持续打卡",
      unlocked: totalActiveDays >= 5,
      independent: totalActiveDays >= 5,
      stamp: totalActiveDays >= 5 ? "已达成" : `${totalActiveDays} / 5 天`,
      summary:
        totalActiveDays >= 5
          ? `已在不同日期累计学习 ${totalActiveDays} 天`
          : "累计在 5 个不同日期留下学习记录（不因漏一天清零）",
      hint: `再坚持 ${Math.max(0, 5 - totalActiveDays)} 天学习打卡`,
      current: Math.min(totalActiveDays, 5),
      target: 5,
      destination: "words",
    },
  ];

  const unlockedCount = cards.filter((c) => c.unlocked).length;
  const locked = cards.filter((c) => !c.unlocked);
  const nextCard =
    locked.length > 0
      ? [...locked].sort((a, b) => {
          const ratioDiff = b.current / b.target - a.current / a.target;
          if (Math.abs(ratioDiff) > 0.001) return ratioDiff;
          return a.target - a.current - (b.target - b.current);
        })[0]
      : null;

  return {
    todayDate: today,
    todayActive,
    weekDays,
    weekActiveCount,
    weekTarget: 5,
    totalActiveDays,
    currentStreak,
    rank,
    dailyQuests,
    dailyQuestsCompleted,
    dailyQuestsTotal: dailyQuests.length,
    stageLadder,
    activeStageIndex,
    noticeCourseDoneToday,
    cards,
    unlockedCount,
    totalCards: cards.length,
    nextCard,
  };
}
