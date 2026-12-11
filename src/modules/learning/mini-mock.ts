import { lessons } from "./content";
import { matchesEnglishAnswer } from "./answers";
import { wordFormTasks } from "./word-form";
import { sentenceTasks, sentenceTaskVersion } from "./sentence-expression";
import { sentenceCheck } from "./sentence-expression-evidence";
import { readingTexts } from "./reading";

export type MockLevelId = "grade7" | "grade8" | "grade9";
export type MockSectionKind = "grammar" | "word-form" | "sentences" | "reading";

export interface MockQuestion {
  id: string;
  section: MockSectionKind;
  sectionLabel: string;
  kind: "choice" | "text";
  title: string;
  prompt: string;
  translation?: string;
  context?: string;
  choices?: string[];
  correctChoice?: number;
  baseWord?: string;
  baseMeaning?: string;
  instruction?: string;
  modelAnswer: string;
  explanation: string;
  lessonId?: string;
  checkText?: (answer: string) => boolean;
}

export interface MockLevelInfo {
  id: MockLevelId;
  title: string;
  subtitle: string;
  minutes: number;
}

export interface MiniMockRecord {
  id: string;
  levelId: MockLevelId;
  at: string;
  score: number;
  total: number;
  durationSec: number;
  sections: Record<MockSectionKind, { correct: number; total: number }>;
  paperRound?: number;
  questionIds?: string[];
}

export const mockLevels: readonly MockLevelInfo[] = [
  {
    id: "grade7",
    title: "初一打底关",
    subtitle: "基础语法 + 名词/代词词形 + 否定疑问改写 + 简短阅读（10题动态组卷）",
    minutes: 10,
  },
  {
    id: "grade8",
    title: "初二提分关",
    subtitle: "核心时态/比较级 + 词性派生 + 过去/将来/感叹句 + 阅读理解（10题动态组卷）",
    minutes: 12,
  },
  {
    id: "grade9",
    title: "初三保底关",
    subtitle: "完成时/被动/从句 + 换语境词形 + 反意/被动/同义转换 + 阅读（10题动态组卷）",
    minutes: 15,
  },
];

const levelPools: Record<
  MockLevelId,
  {
    grammarCount: number;
    wordFormCount: number;
    sentenceCount: number;
    grammarLessons: string[];
    wordFormCategories: string[];
    preferContextCheck: boolean;
    sentenceGoals: string[];
    readingIndices: number[];
  }
> = {
  grade7: {
    grammarCount: 4,
    wordFormCount: 3,
    sentenceCount: 2,
    grammarLessons: [
      "be-verbs",
      "noun-number",
      "personal-pronouns",
      "present-simple",
      "articles",
      "possessive-pronouns",
      "there-be",
      "present-continuous",
      "time-prepositions",
      "place-prepositions",
      "uncountable-nouns",
      "questions",
      "imperatives",
      "demonstrative-pronouns",
      "noun-possessives",
      "yes-no-answers",
    ],
    wordFormCategories: ["number", "pronoun"],
    preferContextCheck: false,
    sentenceGoals: [
      "negative-be",
      "question-do",
      "negative-do",
      "question-be",
      "wh-where-when",
      "negative-modal",
      "question-modal",
    ],
    readingIndices: [0, 1, 2],
  },
  grade8: {
    grammarCount: 4,
    wordFormCount: 3,
    sentenceCount: 2,
    grammarLessons: [
      "past-simple",
      "comparatives",
      "adjective-adverb",
      "future-simple",
      "past-continuous",
      "modal-verbs",
      "conjunctions",
      "exclamations",
      "reflexive-pronouns",
      "indefinite-pronouns",
      "adverb-comparison",
      "numerals",
      "double-objects",
      "alternative-questions",
      "declarative-negatives",
      "verbs-and-objects",
    ],
    wordFormCategories: ["comparison", "building", "verb"],
    preferContextCheck: false,
    sentenceGoals: [
      "negative-past",
      "exclamation-how",
      "question-past",
      "negative-future",
      "question-future",
      "exclamation-what",
      "wh-how-long-often",
    ],
    readingIndices: [2, 3, 4, 1],
  },
  grade9: {
    grammarCount: 3,
    wordFormCount: 3,
    sentenceCount: 3,
    grammarLessons: [
      "present-perfect",
      "passive-voice",
      "conditional-time",
      "relative-clauses",
      "infinitives",
      "gerunds",
      "tag-questions",
      "object-complements",
      "word-formation",
      "sentence-roles",
      "modal-verbs",
      "comparatives",
    ],
    wordFormCategories: ["building", "comparison", "verb", "pronoun", "number"],
    preferContextCheck: true,
    sentenceGoals: [
      "tag-question",
      "passive-voice",
      "too-to-so-that",
      "negative-perfect",
      "question-perfect",
      "spend-it-takes",
    ],
    readingIndices: [4, 5, 6, 3],
  },
};

function selectFromPool<T extends { id: string }>(
  pool: readonly T[],
  count: number,
  roundIndex: number,
  excludeIds?: ReadonlySet<string>,
): T[] {
  if (!pool.length || count <= 0) return [];
  const shift = ((roundIndex % pool.length) + pool.length) % pool.length;
  const rotated = [...pool.slice(shift), ...pool.slice(0, shift)];
  const unseen = excludeIds?.size
    ? rotated.filter((item) => !excludeIds.has(item.id))
    : rotated;
  const seen = excludeIds?.size
    ? rotated.filter((item) => excludeIds.has(item.id))
    : [];
  return [...unseen, ...seen].slice(0, count);
}

export function buildMiniMockPaper(
  levelId: MockLevelId,
  roundIndex = 0,
  excludeIds?: ReadonlySet<string>,
): MockQuestion[] {
  const spec = levelPools[levelId];
  const safeRound = Math.max(0, Math.floor(Number.isFinite(roundIndex) ? roundIndex : 0));
  const questions: MockQuestion[] = [];

  // 1. Grammar pool (rotates across lessons AND across review/practice question indices)
  const grammarCandidates: MockQuestion[] = [];
  for (const lessonId of spec.grammarLessons) {
    const lesson = lessons.find((item) => item.id === lessonId);
    if (!lesson) continue;
    const poolQs = [...lesson.review, ...lesson.practice];
    if (!poolQs.length) continue;
    const qIndex = safeRound % poolQs.length;
    const q = poolQs[qIndex];
    grammarCandidates.push({
      id: `mock-grammar-${lesson.id}-${qIndex}`,
      section: "grammar",
      sectionLabel: "语法选择",
      kind: "choice",
      title: lesson.title,
      prompt: q.prompt,
      translation: q.translation,
      choices: q.choices,
      correctChoice: q.answer,
      modelAnswer: q.choices[q.answer],
      explanation: q.explanation,
      lessonId: lesson.id,
    });
  }
  questions.push(
    ...selectFromPool(
      grammarCandidates,
      spec.grammarCount,
      safeRound * spec.grammarCount,
      excludeIds,
    ),
  );

  // 2. Word-form pool
  const wfMatched = wordFormTasks.filter((task) =>
    spec.wordFormCategories.includes(task.category),
  );
  const wfOrdered = spec.preferContextCheck
    ? [
        ...wfMatched.filter((t) => t.stage === "context-check"),
        ...wfMatched.filter((t) => t.stage !== "context-check"),
      ]
    : [
        ...wfMatched.filter((t) => t.stage === "foundation"),
        ...wfMatched.filter((t) => t.stage !== "foundation"),
      ];
  const wfCandidates: MockQuestion[] = wfOrdered.map((task) => ({
    id: `mock-wf-${task.id}`,
    section: "word-form",
    sectionLabel: "词形转换",
    kind: "text",
    title: `用所给词适当形式填空（${task.baseWord}）`,
    prompt: task.template,
    translation: task.translation,
    baseWord: task.baseWord,
    baseMeaning: task.baseMeaning,
    modelAnswer: task.modelAnswer,
    explanation: task.explanation,
    checkText: (answer) => matchesEnglishAnswer(answer, task.answers),
  }));
  questions.push(
    ...selectFromPool(
      wfCandidates,
      spec.wordFormCount,
      safeRound * spec.wordFormCount,
      excludeIds,
    ),
  );

  // 3. Sentence transformation pool
  const sentMatched = sentenceTasks.filter((task) =>
    spec.sentenceGoals.includes(task.goalId),
  );
  const sentCandidates: MockQuestion[] = sentMatched.map((task) => {
    const version = sentenceTaskVersion(task);
    return {
      id: `mock-sent-${task.id}`,
      section: "sentences",
      sectionLabel: "句型改写",
      kind: "text",
      title: task.goalLabel,
      prompt: task.original,
      translation: task.translation,
      instruction: task.instruction,
      modelAnswer: task.modelAnswer,
      explanation: task.explanation,
      checkText: (answer) => sentenceCheck(version, answer) === "matched",
    };
  });
  questions.push(
    ...selectFromPool(
      sentCandidates,
      spec.sentenceCount,
      safeRound * spec.sentenceCount,
      excludeIds,
    ),
  );

  // 4. Reading comprehension pool (rotates passages and questions across rounds)
  const readingCandidates: MockQuestion[] = [];
  for (const idx of spec.readingIndices) {
    const text = readingTexts[idx];
    if (!text) continue;
    for (let qi = 0; qi < text.questions.length; qi++) {
      const rq = text.questions[qi];
      readingCandidates.push({
        id: `mock-read-${text.id}-${qi}`,
        section: "reading",
        sectionLabel: "阅读理解",
        kind: "choice",
        title: text.title,
        context: text.sentences.map((s) => s.en).join(" "),
        prompt: rq.question,
        translation: rq.translation,
        choices: rq.choices,
        correctChoice: rq.answer,
        modelAnswer: rq.choices[rq.answer],
        explanation: rq.explanation,
      });
    }
  }
  questions.push(...selectFromPool(readingCandidates, 1, safeRound, excludeIds));

  return questions;
}

export function miniMockStorageKey(owner: string): string {
  return `english-mini-mock-v1:${owner || "guest"}`;
}

export function readMiniMockHistory(raw: string | null): MiniMockRecord[] {
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (item): item is MiniMockRecord =>
        Boolean(item) &&
        typeof item.id === "string" &&
        typeof item.levelId === "string" &&
        typeof item.score === "number" &&
        typeof item.total === "number" &&
        item.total > 0,
    );
  } catch {
    return [];
  }
}

export function appendMiniMockRecord(
  existing: MiniMockRecord[],
  record: MiniMockRecord,
): MiniMockRecord[] {
  return [...existing.filter((item) => item.id !== record.id), record].slice(-30);
}
