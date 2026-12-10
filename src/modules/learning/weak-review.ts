import {
  clozeTaskMeta,
  lessonMeta,
  listeningTaskMeta,
  readingTaskMeta,
  wordFormTaskMeta,
} from "./catalog-meta";
import { readStateStrict } from "./progress";
import { latestCurrentSentenceAttempts } from "./sentence-expression";
import {
  readSentenceStateStrict,
  sentenceExpressionKey,
  sentenceMirrorOwnerKey,
} from "./sentence-expression-evidence";
import { latestSkillRecords, readSkillRecordsStrict, type SkillKind } from "./skills";
import { readWordBank, wordBankIndex, wordBankKey } from "./word-bank-meta";

export interface WeakGrammarItem {
  lessonId: string;
  title: string;
  due: boolean;
}

export interface WeakSkillGroup {
  kind: Exclude<SkillKind, "writing" | "oral-response" | "short-answer">;
  label: string;
  count: number;
  dueCount: number;
}

export interface WeakReviewSummary {
  dueWords: number;
  weakWords: number;
  grammarItems: WeakGrammarItem[];
  skillGroups: WeakSkillGroup[];
  weakSentences: number;
  totalItems: number;
}

/** Read-only summary of items needing consolidation based strictly on saved evidence. */
export function weakReviewSummary(
  storage: Pick<Storage, "getItem">,
  now: number,
): WeakReviewSummary {
  if (!Number.isFinite(now)) throw new Error("巩固时间参数无效。");
  const owner = storage.getItem("english-local-owner-v1") || "guest";
  const bank = readWordBank(storage.getItem(wordBankKey));
  if (!bank) throw new Error("词卡记录无法读取。");
  const grammar = readStateStrict(storage.getItem("english-learning-v1"));
  const skills = readSkillRecordsStrict(storage.getItem("english-skills-v1")).filter(
    (record) => Date.parse(record.at) <= now,
  );
  const sentences = readSentenceStateStrict(
    storage.getItem(sentenceMirrorOwnerKey) === owner
      ? storage.getItem(sentenceExpressionKey)
      : null,
  );

  let dueWords = 0;
  let weakWords = 0;
  for (const [id] of wordBankIndex) {
    const value = bank.entries[id];
    if (!value || value[0] > now) continue;
    const isDue = value[1] <= now;
    if (isDue) dueWords++;
    const pastReviews = value[4].filter((review) => review[1] <= now);
    const latest = pastReviews.sort((a, b) => b[1] - a[1])[0];
    const independentPass = latest && latest[3] === 1 && latest[4] === 0;
    if (isDue || !independentPass) weakWords++;
  }

  const grammarLatest = new Map<string, (typeof grammar.attempts)[number]>();
  for (const attempt of grammar.attempts) {
    if (attempt.mode === "diagnostic" || Date.parse(attempt.at) > now) continue;
    if (!lessonMeta.some((l) => l.id === attempt.lessonId)) continue;
    const old = grammarLatest.get(attempt.lessonId);
    if (!old || Date.parse(attempt.at) > Date.parse(old.at)) {
      grammarLatest.set(attempt.lessonId, attempt);
    }
  }
  const grammarItems: WeakGrammarItem[] = [];
  for (const lesson of lessonMeta) {
    const dueAt = grammar.progress[lesson.id]?.due;
    const isDue = Boolean(dueAt && Date.parse(dueAt) <= now);
    const latest = grammarLatest.get(lesson.id);
    const needsWork = Boolean(latest && (latest.correct < latest.total || latest.hinted));
    if (isDue || needsWork) {
      grammarItems.push({ lessonId: lesson.id, title: lesson.title, due: isDue });
    }
  }
  grammarItems.sort((a, b) => Number(b.due) - Number(a.due));

  const skillDefs: {
    kind: WeakSkillGroup["kind"];
    label: string;
    tasks: readonly { id: string }[];
  }[] = [
    { kind: "listening", label: "听记", tasks: listeningTaskMeta },
    { kind: "reading", label: "阅读", tasks: readingTaskMeta },
    { kind: "cloze", label: "语篇词汇", tasks: clozeTaskMeta },
    { kind: "word-form", label: "词形应用", tasks: wordFormTaskMeta },
  ];
  const skillGroups: WeakSkillGroup[] = [];
  for (const def of skillDefs) {
    const latest = latestSkillRecords(skills, def.kind);
    let count = 0;
    let dueCount = 0;
    for (const task of def.tasks) {
      const rec = latest.get(task.id);
      if (!rec) continue;
      if (rec.correct !== true || rec.assisted) {
        count++;
        if (now - Date.parse(rec.at) >= 86400000) dueCount++;
      }
    }
    if (count > 0) {
      skillGroups.push({ kind: def.kind, label: def.label, count, dueCount });
    }
  }

  let weakSentences = 0;
  for (const event of latestCurrentSentenceAttempts(sentences, now).values()) {
    if (event.check !== "matched" || event.assisted) weakSentences++;
  }

  const totalItems =
    weakWords +
    grammarItems.length +
    skillGroups.reduce((sum, g) => sum + g.count, 0) +
    weakSentences;

  return {
    dueWords,
    weakWords,
    grammarItems,
    skillGroups,
    weakSentences,
    totalItems,
  };
}
