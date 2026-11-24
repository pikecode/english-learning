import { mergeSentenceStates, readSentenceStateStrict } from "../learning/sentence-expression-evidence";
import type { WordBankState, BankReview, BankEvidence } from "../learning/word-bank";
import { confidenceFact } from "../learning/grammar-confidence";
import {
  emptyState,
  recordAttempt,
  assertAttemptNotBackdated,
  attemptFact,
  type State,
} from "../learning/progress";
import type { PassageProgress } from "../learning/passages";
import type { WordEvidence } from "../learning/vocabulary-profile";
import type { SkillRecord } from "../learning/skills";
import { learningKeys, parseSnapshot, type LearningSnapshot } from "./backup";
export const deviceCursorKeys = [
  "english-passage-cursor",
  "english-grammar-session-v1",
] as const;
export class SyncConflict extends Error {
  readonly path: string;
  constructor(path: string) {
    super("部分学习记录需要核对，请打开备份选择要保留的进度。");
    this.path = path;
  }
}
function canonical(value: unknown): string {
  if (Array.isArray(value)) return `[${value.map(canonical).join(",")}]`;
  if (value && typeof value === "object")
    return `{${Object.entries(value)
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([key, item]) => `${JSON.stringify(key)}:${canonical(item)}`)
      .join(",")}}`;
  return JSON.stringify(value) ?? "undefined";
}
export function sameData(left: unknown, right: unknown) {
  return canonical(left) === canonical(right);
}
function mergeValue<T>(
  base: T | undefined,
  local: T | undefined,
  remote: T | undefined,
  path: string,
  resolve: (base: T | undefined, local: T, remote: T) => T,
): T | undefined {
  if (sameData(local, remote)) return local;
  if (sameData(local, base)) return remote;
  if (sameData(remote, base)) return local;
  if (local === undefined || remote === undefined) throw new SyncConflict(path);
  return resolve(base, local, remote);
}
function mergeRecordMap<T>(
  base: Record<string, T>,
  local: Record<string, T>,
  remote: Record<string, T>,
  path: string,
  resolve: (base: T | undefined, local: T, remote: T, key: string) => T,
): Record<string, T> {
  const result: Record<string, T> = {};
  const own = (map: Record<string, T>, key: string) => Object.prototype.hasOwnProperty.call(map, key) ? map[key] : undefined;
  const keys = new Set([
    ...Object.keys(base),
    ...Object.keys(local),
    ...Object.keys(remote),
  ]);
  for (const key of [...keys].sort()) {
    const value = mergeValue(
      own(base, key),
      own(local, key),
      own(remote, key),
      `${path}/${key}`,
      (previous, left, right) => resolve(previous, left, right, key),
    );
    if (value !== undefined) Object.defineProperty(result, key, { value, enumerable: true, configurable: true, writable: true });
  }
  return result;
}
function mergeEvents<T extends { at: string }>(
  base: T[],
  local: T[],
  remote: T[],
  id: (event: T) => string,
  path: string,
): T[] {
  const map = (events: T[]) =>
    Object.fromEntries(events.map((event) => [id(event), event]));
  const result = mergeRecordMap(
    map(base),
    map(local),
    map(remote),
    path,
    () => {
      throw new SyncConflict(path);
    },
  );
  return Object.values(result).sort(
    (a, b) => Date.parse(a.at) - Date.parse(b.at) || id(a).localeCompare(id(b)),
  );
}
function mergeGrammar(
  base: State | undefined,
  local: State,
  remote: State,
): State {
  const previous = base ?? emptyState;
  const confidenceEvents = (value: State) => (value.reviewConfidence ?? []).map(payload => ({ at: payload[1], payload }));
  const attempts = mergeEvents(
    previous.attempts,
    local.attempts,
    remote.attempts,
    (event) => event.id,
    "专项作答",
  );
  const ids = new Set(attempts.map((event) => event.id));
  if (previous.attempts.some((event) => !ids.has(event.id)))
    throw new SyncConflict("专项历史删除");
  const oldIds = new Set(previous.attempts.map((event) => event.id));
  const added = attempts.filter((event) => !oldIds.has(event.id));
  const changedLessons = new Set(added.map((event) => event.lessonId));
  const stableProgress = mergeRecordMap(
    previous.progress,
    local.progress,
    remote.progress,
    "专项进度",
    (before, left, right, key) => {
      if (changedLessons.has(key)) return before ?? { level: 0, due: null };
      throw new SyncConflict(`专项进度/${key}`);
    },
  );
  for (const id of changedLessons) {
    if (previous.progress[id]) stableProgress[id] = previous.progress[id];
    else delete stableProgress[id];
  }
  let state: State = {
    version: 1,
    attempts: [...previous.attempts],
    progress: stableProgress,
    ...([previous, local, remote].some(value => value.reviewConfidence !== undefined) ? {
      reviewConfidence: mergeEvents(
        confidenceEvents(previous), confidenceEvents(local), confidenceEvents(remote),
        event => event.payload[0], "专项回顾自评",
      ).map(event => event.payload),
    } : {}),
    ...((previous.questionVersions || local.questionVersions || remote.questionVersions) ? {
      questionVersions: mergeRecordMap(previous.questionVersions ?? {}, local.questionVersions ?? {}, remote.questionVersions ?? {}, "专项题目版本", () => { throw new SyncConflict("专项题目版本"); }),
    } : {}),
  };
  for (const attempt of added) state = recordAttempt(state, attempt);
  return { ...state, attempts };
}
function earlierDate(
  left: string | null | undefined,
  right: string | null | undefined,
): string | null {
  if (!left) return right ?? null;
  if (!right) return left;
  return Date.parse(left) <= Date.parse(right) ? left : right;
}
function mergeWord(
  base: WordEvidence | undefined,
  local: WordEvidence,
  remote: WordEvidence,
): WordEvidence {
  const reviews = mergeEvents(
    base?.reviews ?? [],
    local.reviews ?? [],
    remote.reviews ?? [],
    (event) => event.id,
    "词汇复测",
  );
  const newest = Date.parse(local.at) >= Date.parse(remote.at) ? local : remote;
  const sameTime = local.at === remote.at;
  return {
    ...newest,
    status:
      sameTime && local.status !== remote.status ? "learning" : newest.status,
    level: Math.min(local.level ?? 0, remote.level ?? 0),
    dueAt:
      earlierDate(local.dueAt, remote.dueAt) ??
      new Date(Date.parse(newest.at) + 86400000).toISOString(),
    reviews,
  };
}
function mergePassage(
  base: PassageProgress | undefined,
  local: PassageProgress,
  remote: PassageProgress,
): PassageProgress {
  const recalled = mergeRecordMap(
    base?.recalled ?? {},
    local.recalled,
    remote.recalled,
    "背诵证据",
    () => {
      throw new SyncConflict("同句背诵");
    },
  );
  const transfer = mergeValue(
    base?.transfer, local.transfer, remote.transfer, "换词完成",
    () => { throw new SyncConflict("换词完成"); },
  ) ?? false;
  return {
    listened: [...new Set([...local.listened, ...remote.listened])].sort(
      (a, b) => a - b,
    ),
    followed: [...new Set([...local.followed, ...remote.followed])].sort(
      (a, b) => a - b,
    ),
    recalled,
    // A used hint remains evidence across retries and devices. Completed legacy
    // records carry no information about help and must not become independent.
    transferHelpUsed:
      local.transferHelpUsed === true || remote.transferHelpUsed === true
        ? true
        : (local.transfer && local.transferHelpUsed === undefined) ||
            (remote.transfer && remote.transferHelpUsed === undefined)
          ? undefined
          : transfer && (local.transferHelpUsed === false || remote.transferHelpUsed === false)
            ? false
            : undefined,
    transfer,
    updatedAt:
      Date.parse(local.updatedAt) >= Date.parse(remote.updatedAt)
        ? local.updatedAt
        : remote.updatedAt,
    dueAt: earlierDate(local.dueAt, remote.dueAt),
  };
}
interface PassageCheck {
  id?: string;
  passageId: string;
  at: string;
  firstCorrect: boolean;
}
function resolveKey(
  key: string,
  base: unknown,
  local: unknown,
  remote: unknown,
): unknown {
  switch (key) {
    case "english-learning-v1":
      return mergeGrammar(
        base as State | undefined,
        local as State,
        remote as State,
      );
    case "english-skills-v1":
      return mergeEvents(
        (base ?? []) as SkillRecord[],
        local as SkillRecord[],
        remote as SkillRecord[],
        (event) => event.id,
        "综合训练",
      );
    case "english-passage-checks":
      return mergeEvents(
        (base ?? []) as PassageCheck[],
        local as PassageCheck[],
        remote as PassageCheck[],
        (event) => event.id ?? `${event.passageId}/${event.at}`,
        "短文理解",
      );
    case "english-wordbank-v1": {
      const left = local as WordBankState, right = remote as WordBankState;
      const before = base as WordBankState | undefined;
      return { version: 1, days: [...new Set([...left.days, ...right.days])].sort(),
        entries: mergeRecordMap(before?.entries ?? {}, left.entries, right.entries, "词卡", (_previous, a, b): BankEvidence => {
          const reviews = new Map<string, BankReview>();
          for (const review of [...a[4], ...b[4]]) {
            if (reviews.has(review[0]) && !sameData(reviews.get(review[0]), review)) throw new SyncConflict("词卡检查");
            reviews.set(review[0], review);
          }
          const recent = [...reviews.values()].sort((x, y) => x[1] - y[1] || x[0].localeCompare(y[0])).slice(-2);
          return [Math.max(a[0], b[0]), Math.min(a[1], b[1]), Math.min(a[2], b[2]), Math.min(a[3], b[3]) as 0 | 1, recent];
        }) };
    }
    case "english-vocabulary-v1":
      return mergeRecordMap(
        (base ?? {}) as Record<string, WordEvidence>,
        local as Record<string, WordEvidence>,
        remote as Record<string, WordEvidence>,
        "词汇",
        mergeWord,
      );
    case "english-passages-v1": {
      const before = base as
        { version: 1; progress: Record<string, PassageProgress> } | undefined;
      const left = local as {
        version: 1;
        progress: Record<string, PassageProgress>;
      };
      const right = remote as {
        version: 1;
        progress: Record<string, PassageProgress>;
      };
      return {
        version: 1,
        progress: mergeRecordMap(
          before?.progress ?? {},
          left.progress,
          right.progress,
          "短文",
          mergePassage,
        ),
      };
    }
    default:
      throw new SyncConflict(key);
  }
}
export function mergeSnapshots(
  base: LearningSnapshot,
  local: LearningSnapshot,
  remote: LearningSnapshot,
): LearningSnapshot {
  if (!parseSnapshot(base) || !parseSnapshot(local) || !parseSnapshot(remote))
    throw new Error("学习记录格式需要核对。");
  const result: LearningSnapshot = {};
  for (const key of learningKeys) {
    if (key === "english-sentences-v1") {
      if ([base[key], local[key], remote[key]].some(value => value !== undefined)) {
        try { result[key] = JSON.stringify(mergeSentenceStates(readSentenceStateStrict(base[key] ?? null), readSentenceStateStrict(local[key] ?? null), readSentenceStateStrict(remote[key] ?? null))); }
        catch { throw new SyncConflict("句子表达"); }
      }
      continue;
    }
    if (deviceCursorKeys.includes(key as (typeof deviceCursorKeys)[number])) {
      if (local[key] !== undefined) result[key] = local[key];
      continue;
    }
    const parse = (value: string | undefined) =>
      value === undefined ? undefined : JSON.parse(value);
    if (key === "english-learning-v1" && base[key] !== undefined) {
      const before = parse(base[key]) as State;
      const ids = new Set(before.attempts.map(attempt => attempt.id));
      for (const branch of [local[key], remote[key]]) {
        const confidence = new Map((branch === undefined ? [] : (parse(branch) as State).reviewConfidence ?? []).map(event => [event[0], confidenceFact(event)]));
        for (const event of before.reviewConfidence ?? []) {
          if (confidence.get(event[0]) !== confidenceFact(event)) throw new SyncConflict("专项回顾自评修改或删除");
        }
        const incoming = branch === undefined ? [] : (parse(branch) as State).attempts;
        const previousFacts = new Map(incoming.map(attempt => [attempt.id, attemptFact(attempt)]));
        for (const attempt of before.attempts) {
          if (!previousFacts.has(attempt.id)) throw new SyncConflict("专项历史删除");
          if (previousFacts.get(attempt.id) !== attemptFact(attempt)) throw new SyncConflict("专项作答");
        }
        for (const attempt of incoming) if (!ids.has(attempt.id)) {
          try { assertAttemptNotBackdated(before, attempt); }
          catch { throw new SyncConflict("专项记录时间顺序"); }
        }
      }
    }
    const merged = mergeValue(
      parse(base[key]),
      parse(local[key]),
      parse(remote[key]),
      key,
      (before, left, right) => resolveKey(key, before, left, right),
    );
    if (merged !== undefined) result[key] = JSON.stringify(merged);
  }
  return result;
}
export function serverSyncSnapshot(
  merged: LearningSnapshot,
  remote: LearningSnapshot,
): LearningSnapshot {
  const result = { ...merged };
  for (const key of deviceCursorKeys) {
    delete result[key];
    if (remote[key] !== undefined) result[key] = remote[key];
  }
  return result;
}
export function sameSnapshot(
  left: LearningSnapshot,
  right: LearningSnapshot,
): boolean {
  return learningKeys.every((key) =>
    sameData(
      left[key] === undefined ? undefined : JSON.parse(left[key]!),
      right[key] === undefined ? undefined : JSON.parse(right[key]!),
    ),
  );
}
