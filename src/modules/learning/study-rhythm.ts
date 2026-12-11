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

const shanghaiOffsetMs = 8 * 3600000;
const dayMs = 86400000;
const weekLabels = ["一", "二", "三", "四", "五", "六", "日"] as const;

export type StudyDestination =
  | "words"
  | "passages"
  | "grammar"
  | "skills"
  | "sentences"
  | "course";

export interface StudyWeekDay {
  date: string;
  label: string;
  isToday: boolean;
  active: boolean;
  future: boolean;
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
  for (const day of bank.days) {
    if (day <= today) activeDays.add(day);
  }
  for (const [id, evidence] of Object.entries(bank.entries)) {
    if (!knownWordIds.has(id) || evidence[0] > now) continue;
    wordsStarted++;
    addTimestamp(evidence[0]);
    for (const review of evidence[4]) {
      if (review[1] <= now) {
        addTimestamp(review[1]);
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
    if (sentenceSteps > 0 || progress.transfer) addTimestamp(updatedAt);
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
    skillKinds.add(record.kind);
  }
  const noticeCheck = noticeTimeProgress(skills, now).check;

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
    sentenceAttempts++;
    if (attempt.check === "matched" && !attempt.assisted) {
      sentenceIndependentMatch = true;
    }
  }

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
    cards,
    unlockedCount,
    totalCards: cards.length,
    nextCard,
  };
}
