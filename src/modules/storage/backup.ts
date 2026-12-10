import { readSentenceStateStrict, sentenceExpressionKey, sentenceMirrorOwnerKey } from "../learning/sentence-expression-evidence";
import { newLearningId } from "../learning/id";
import { commitGrammar, grammarRestoreEpochKey } from "./grammar-store";
import { readVocabularyProfileStrict } from "../learning/vocabulary-profile";
import { readWordBank } from "../learning/word-bank-meta";
import { readStateStrict } from "../learning/progress";
import { readCursor, readPassageState } from "../learning/passages";
import { readGrammarCursorStrict } from "../learning/grammar-session";
import { readSkillRecordsStrict } from "../learning/skills";
export const learningKeys = [
  "english-wordbank-v1",
  "english-learning-v1",
  "english-passages-v1",
  "english-passage-cursor",
  "english-passage-checks",
  "english-vocabulary-v1",
  "english-skills-v1",
  "english-grammar-session-v1",
  "english-sentences-v1",
] as const;
export type LearningSnapshot = Partial<
  Record<(typeof learningKeys)[number], string>
>;
export interface BackupFile {
  version: 1;
  exportedAt: string;
  data: LearningSnapshot;
}
function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value && typeof value === "object" && !Array.isArray(value));
}
function validValue(key: string, raw: string): boolean {
  const value = JSON.parse(raw);
  switch (key) {
    case "english-wordbank-v1": return readWordBank(raw) !== null;
    case "english-sentences-v1":
      readSentenceStateStrict(raw); return true;
    case "english-learning-v1":
      readStateStrict(raw);
      return true;
    case "english-passages-v1": {
      if (!isRecord(value) || value.version !== 1 || !isRecord(value.progress))
        return false;
      const loaded = readPassageState(raw);
      return Object.keys(loaded).length === Object.keys(value.progress).length;
    }
    case "english-passage-cursor":
      return readCursor(raw) !== null;
    case "english-grammar-session-v1":
      return readGrammarCursorStrict(raw) !== null;
    case "english-passage-checks":
      return (
        Array.isArray(value) &&
        value.every(
          (item) =>
            isRecord(item) &&
            typeof item.passageId === "string" &&
            typeof item.at === "string" &&
            Number.isFinite(Date.parse(item.at)) &&
            typeof item.firstCorrect === "boolean",
        )
      );
    case "english-skills-v1":
      return (
        Array.isArray(value) && readSkillRecordsStrict(raw).length === value.length
      );
    case "english-vocabulary-v1":
      readVocabularyProfileStrict(raw);
      return true;
    default:
      return false;
  }
}
export function parseSnapshot(value: unknown): LearningSnapshot | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  const entries = Object.entries(value);
  if (entries.length > learningKeys.length) return null;
  for (const [key, item] of entries) {
    if (
      !learningKeys.includes(key as (typeof learningKeys)[number]) ||
      typeof item !== "string" ||
      item.length > 400000
    )
      return null;
    try {
      if (!validValue(key, item)) return null;
    } catch {
      return null;
    }
  }
  return value as LearningSnapshot;
}
export function captureSnapshot(): LearningSnapshot {
  const data: LearningSnapshot = {};
  for (const key of learningKeys) {
    if (key === sentenceExpressionKey && localStorage.getItem(sentenceMirrorOwnerKey) !== (localStorage.getItem("english-local-owner-v1") || "guest")) continue;
    const value = localStorage.getItem(key);
    if (value !== null) data[key] = value;
  }
  return data;
}
export async function restoreSnapshot(data: LearningSnapshot, targetOwner?: string, expectedGrammar?: string | null, expectedSentences?: string | null, preserveSentenceProfile = false) {
  const before = captureSnapshot();
  const previousSentenceOwner = localStorage.getItem(sentenceMirrorOwnerKey);
  const previousEpoch = localStorage.getItem(grammarRestoreEpochKey);
  const previousOwner = localStorage.getItem("english-local-owner-v1");
  const owner = targetOwner ?? previousOwner ?? "guest";
  const epoch = newLearningId();
  localStorage.setItem("english-before-restore", JSON.stringify({ version: 1, exportedAt: new Date().toISOString(), data: before }));
  const apply = (snapshot: LearningSnapshot) => {
    for (const key of learningKeys) {
      if (snapshot[key] === undefined) localStorage.removeItem(key);
      else localStorage.setItem(key, snapshot[key]!);
    }
  };
  let prepared = false;
  try {
    await commitGrammar(owner, () => readStateStrict(data["english-learning-v1"] ?? null),
      () => localStorage.getItem("english-local-owner-v1") === previousOwner || localStorage.getItem("english-local-owner-v1") === targetOwner,
      AbortSignal.timeout(5000), {
        epoch, raw: data["english-learning-v1"] ?? null, expected: expectedGrammar,
        sentence: { raw: data[sentenceExpressionKey] ?? null, expected: expectedSentences, preserveProfile: preserveSentenceProfile },
        prepare: (previous, previousSentence, nextSentence) => {
          if (owner === (previousOwner ?? "guest")) {
            if (previous === null) delete before["english-learning-v1"]; else before["english-learning-v1"] = previous;
            if (previousSentence == null) delete before[sentenceExpressionKey]; else before[sentenceExpressionKey] = previousSentence;
          }
          prepared = true;
          const actual = { ...data };
          if (nextSentence == null) delete actual[sentenceExpressionKey]; else actual[sentenceExpressionKey] = nextSentence;
          apply(actual);
          localStorage.setItem(sentenceMirrorOwnerKey, owner);
          localStorage.setItem(grammarRestoreEpochKey, epoch);
          if (targetOwner !== undefined) localStorage.setItem("english-local-owner-v1", targetOwner);
        },
      });
  } catch (error) {
    if (!prepared) throw error;
    if (previousSentenceOwner === null) localStorage.removeItem(sentenceMirrorOwnerKey); else localStorage.setItem(sentenceMirrorOwnerKey, previousSentenceOwner);
    if (previousEpoch === null) localStorage.removeItem(grammarRestoreEpochKey);
    else localStorage.setItem(grammarRestoreEpochKey, previousEpoch);
    if (previousOwner === null) localStorage.removeItem("english-local-owner-v1");
    else localStorage.setItem("english-local-owner-v1", previousOwner);
    localStorage.removeItem("english-before-restore");
    apply(before);
    globalThis.window?.dispatchEvent(new Event("english-learning-change"));
    throw error;
  }
}
