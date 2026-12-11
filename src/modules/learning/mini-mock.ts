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
}

export const mockLevels: readonly MockLevelInfo[] = [
  {
    id: "grade7",
    title: "初一打底关",
    subtitle: "基础语法 + 名词/代词词形 + 否定疑问改写 + 简短阅读（10题）",
    minutes: 10,
  },
  {
    id: "grade8",
    title: "初二提分关",
    subtitle: "核心时态/比较级 + 词性派生 + 过去/将来/感叹句 + 阅读理解（10题）",
    minutes: 12,
  },
  {
    id: "grade9",
    title: "初三保底关",
    subtitle: "完成时/被动/从句 + 高频词形 + 反意/被动/同义转换 + 阅读（10题）",
    minutes: 15,
  },
];

const levelSpecs: Record<
  MockLevelId,
  {
    grammarLessons: string[];
    wordFormIds: string[];
    sentenceIds: string[];
    readingIndex: number;
  }
> = {
  grade7: {
    grammarLessons: ["be-verbs", "noun-number", "personal-pronouns", "present-simple"],
    wordFormIds: ["word-form-box", "word-form-they", "word-form-tooth"],
    sentenceIds: ["sentence-negative-be-1", "sentence-question-do-1"],
    readingIndex: 0,
  },
  grade8: {
    grammarLessons: ["past-simple", "comparatives", "adjective-adverb", "future-simple"],
    wordFormIds: ["word-form-happy", "word-form-easy", "word-form-verb-go"],
    sentenceIds: ["sentence-negative-past-1", "sentence-exclam-how-1"],
    readingIndex: 2,
  },
  grade9: {
    grammarLessons: ["present-perfect", "passive-voice", "conditional-time"],
    wordFormIds: ["word-form-safe", "word-form-possible", "word-form-verb-write-context"],
    sentenceIds: ["sentence-tag-2", "sentence-passive-2", "sentence-tooto-1"],
    readingIndex: 4,
  },
};

export function buildMiniMockPaper(levelId: MockLevelId): MockQuestion[] {
  const spec = levelSpecs[levelId];
  const questions: MockQuestion[] = [];

  for (const lessonId of spec.grammarLessons) {
    const lesson = lessons.find((item) => item.id === lessonId);
    const q = lesson?.review[0] ?? lesson?.practice[0];
    if (!lesson || !q) continue;
    questions.push({
      id: `mock-grammar-${lesson.id}`,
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

  for (const wfId of spec.wordFormIds) {
    const task = wordFormTasks.find((item) => item.id === wfId);
    if (!task) continue;
    questions.push({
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
    });
  }

  for (const sentId of spec.sentenceIds) {
    const task = sentenceTasks.find((item) => item.id === sentId);
    if (!task) continue;
    const version = sentenceTaskVersion(task);
    questions.push({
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
    });
  }

  const text = readingTexts[spec.readingIndex] ?? readingTexts[0];
  const rq = text?.questions[0];
  if (text && rq) {
    questions.push({
      id: `mock-read-${text.id}`,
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
