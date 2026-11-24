import { sentenceVocabulary } from "./sentence-support";
export type WordStatus = "learning" | "self-known" | "checked";
export interface WordReview {
  id: string;
  at: string;
  correct: boolean;
}
export interface WordEvidence {
  status: WordStatus;
  at: string;
  level?: number;
  dueAt?: string;
  reviews?: WordReview[];
}
export type VocabularyProfile = Record<string, WordEvidence>;
const day = 86400000;
export function readVocabularyProfile(raw: string | null): VocabularyProfile {
  try {
    const value = JSON.parse(raw ?? "{}");
    if (!value || typeof value !== "object" || Array.isArray(value)) return {};
    const result: VocabularyProfile = {};
    for (const [word, entry] of Object.entries(value)) {
      const item = entry as WordEvidence;
      if (
        !sentenceVocabulary[word] ||
        !item ||
        !["learning", "self-known", "checked"].includes(item.status) ||
        !Number.isFinite(Date.parse(item.at))
      )
        continue;
      const level =
        Number.isInteger(item.level) && item.level! >= 0 && item.level! <= 3
          ? item.level!
          : 0;
      const dueAt =
        item.dueAt && Number.isFinite(Date.parse(item.dueAt))
          ? item.dueAt
          : new Date(Date.parse(item.at) + day).toISOString();
      const reviews = Array.isArray(item.reviews)
        ? item.reviews.filter(
            (review) =>
              review &&
              typeof review.id === "string" &&
              typeof review.correct === "boolean" &&
              Number.isFinite(Date.parse(review.at)),
          )
        : [];
      result[word] = {
        status: item.status,
        at: item.at,
        level,
        dueAt,
        reviews,
      };
    }
    return result;
  } catch {
    return {};
  }
}
export function unknownWordCount(
  text: string,
  profile: VocabularyProfile,
): number {
  const words = new Set(text.toLowerCase().match(/[a-z]+/g) ?? []);
  return [...words].filter(
    (word) =>
      profile[word]?.status !== "checked" &&
      profile[word]?.status !== "self-known",
  ).length;
}
export function wordLearningMode(
  word: string,
  profile: VocabularyProfile,
): "learn" | "recognise" {
  const status = profile[word.toLowerCase()]?.status;
  return status === "self-known" || status === "checked"
    ? "recognise"
    : "learn";
}
export function recordWordExposure(
  profile: VocabularyProfile,
  word: string,
  at: string,
): VocabularyProfile {
  const previous = profile[word];
  if (!previous) return recordWordLearning(profile, word, "learning", at);
  if (previous.status !== "learning") return profile;
  return {
    ...profile,
    [word]: {
      ...previous,
      at,
      dueAt:
        previous.dueAt ?? new Date(Date.parse(previous.at) + day).toISOString(),
    },
  };
}
export function recordWordLearning(
  profile: VocabularyProfile,
  word: string,
  status: WordStatus,
  at: string,
): VocabularyProfile {
  const previous = profile[word];
  const nextStatus =
    status === "self-known" && previous?.status === "checked"
      ? "checked"
      : status;
  const forgotten = status === "learning";
  return {
    ...profile,
    [word]: {
      ...previous,
      status: nextStatus,
      at,
      level: forgotten ? 0 : (previous?.level ?? 0),
      dueAt: forgotten
        ? new Date(Date.parse(at) + day).toISOString()
        : (previous?.dueAt ?? new Date(Date.parse(at) + day).toISOString()),
      reviews: previous?.reviews ?? [],
    },
  };
}
export function recordWordReview(
  profile: VocabularyProfile,
  word: string,
  review: WordReview,
): VocabularyProfile {
  const previous = profile[word];
  const existing = previous?.reviews?.find(item => item.id === review.id);
  if (existing && (existing.at !== review.at || existing.correct !== review.correct)) throw new Error("词汇复习记录标识冲突，请先导出备份核对。");
  if (!previous || existing) return profile;
  const due = Date.parse(
    previous.dueAt ?? new Date(Date.parse(previous.at) + day).toISOString(),
  );
  const isDue = Date.parse(review.at) >= due;
  const level = review.correct
    ? Math.min((previous.level ?? 0) + Number(isDue), 3)
    : 0;
  const interval = [1, 1, 3, 7][level];
  const dueAt =
    review.correct && !isDue
      ? new Date(due).toISOString()
      : new Date(Date.parse(review.at) + interval * day).toISOString();
  return {
    ...profile,
    [word]: {
      status: review.correct ? "checked" : "learning",
      at: review.at,
      level,
      dueAt,
      reviews: [...(previous.reviews ?? []), review],
    },
  };
}
export function meaningChoices(word: string, correct = sentenceVocabulary[word]): string[] {
  const alternatives = [...new Set(Object.values(sentenceVocabulary))].filter(
    (meaning) => meaning !== correct,
  );
  const offset = word.length % (alternatives.length - 1);
  return [correct, ...alternatives.slice(offset, offset + 2)].sort((a, b) =>
    a.localeCompare(b, "zh"),
  );
}

export function nextUnfamiliarIndex(
  words: { word: string }[],
  profile: VocabularyProfile,
  startIndex = 0,
  now = Date.now(),
  introducedWords: readonly string[] = [],
): number {
  return words.findIndex((item, index) => {
    if (index < startIndex) return false;
    const key = item.word.toLowerCase();
    const evidence = profile[key];
    if (evidence && introducedWords.includes(key)) return false;
    return (
      evidence?.status !== "checked" || Date.parse(evidence.dueAt ?? "") <= now
    );
  });
}

export function readVocabularyProfileStrict(raw: string | null): VocabularyProfile {
  const fail = () => { throw new Error("词汇记录格式无法识别，请先导出备份核对。"); };
  let value: unknown;
  try { value = JSON.parse(raw ?? "{}"); } catch { return fail(); }
  if (!value || typeof value !== "object" || Array.isArray(value)) return fail();
  const ids = new Map<string, string>();
  for (const [word, entry] of Object.entries(value)) {
    if (!Object.hasOwn(sentenceVocabulary, word) || !entry || typeof entry !== "object" || Array.isArray(entry)) return fail();
    const item = entry as WordEvidence;
    if (!["learning", "self-known", "checked"].includes(item.status) || typeof item.at !== "string" || !Number.isFinite(Date.parse(item.at)) ||
      (item.level !== undefined && (!Number.isInteger(item.level) || item.level < 0 || item.level > 3)) ||
      (item.dueAt !== undefined && (typeof item.dueAt !== "string" || !Number.isFinite(Date.parse(item.dueAt)))) ||
      (item.reviews !== undefined && !Array.isArray(item.reviews))) return fail();
    for (const review of item.reviews ?? []) {
      if (!review || typeof review.id !== "string" || !review.id || typeof review.at !== "string" || !Number.isFinite(Date.parse(review.at)) || typeof review.correct !== "boolean") return fail();
      const fact = JSON.stringify([word, review.at, review.correct]);
      if (ids.has(review.id) && ids.get(review.id) !== fact) return fail();
      ids.set(review.id, fact);
    }
  }
  return readVocabularyProfile(raw);
}
