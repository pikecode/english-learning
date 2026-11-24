export interface SentenceVersion {
  taskId: string;
  goalId: string;
  goalLabel: string;
  stage: "foundation" | "context-check";
  relatedTaskId?: string;
  sourceLessonId: string;
  original: string;
  translation: string;
  instruction: string;
  modelAnswer: string;
  answers: string[];
  explanation: string;
}
export interface SentenceAttempt {
  id: string;
  at: string;
  versionId: string;
  text: string;
  assisted: boolean;
  check: "matched" | "needs-review";
  elapsedMs: number | null;
}
export interface SentenceState {
  version: 1;
  versions: Record<string, SentenceVersion>;
  attempts: SentenceAttempt[];
  referenceViews?: Record<string, string>;
}
export const sentenceExpressionKey = "english-sentences-v1";
export const sentenceMirrorOwnerKey = "english-sentences-mirror-owner-v1";
export const sentenceRowKey = (owner: string) => ["sentence-expression", owner];
export const emptySentenceState = (): SentenceState => ({ version: 1, versions: {}, attempts: [] });
const object = (value: unknown): value is Record<string, unknown> => !!value && typeof value === "object" && !Array.isArray(value);
const text = (value: unknown, max: number): value is string => typeof value === "string" && value.trim().length > 0 && value.length <= max;
const knownKeys = (value: object, allowed: string[]) => Object.keys(value).every(key => allowed.includes(key));
export function normalizeSentenceResponse(value: string): string {
  return value.trim().toLowerCase().replace(/[‘’]/g, "'").replace(/[.!?。！？]+$/u, "").trim().replace(/\s+/g, " ");
}
export function sentenceCheck(version: SentenceVersion, response: string): SentenceAttempt["check"] {
  const normalized = normalizeSentenceResponse(response);
  return normalized && version.answers.some(answer => normalizeSentenceResponse(answer) === normalized) ? "matched" : "needs-review";
}
export function validSentenceVersion(value: unknown): value is SentenceVersion {
  if (!object(value) || !knownKeys(value, ["taskId", "goalId", "goalLabel", "stage", "relatedTaskId", "sourceLessonId", "original", "translation", "instruction", "modelAnswer", "answers", "explanation"])) return false;
  if (!text(value.taskId, 128) || !text(value.goalId, 80) || !text(value.goalLabel, 160) || !text(value.sourceLessonId, 128) ||
    !text(value.original, 600) || !text(value.translation, 600) || !text(value.instruction, 240) || !text(value.explanation, 1200) || !text(value.modelAnswer, 400) ||
    !["foundation", "context-check"].includes(value.stage as string) ||
    (value.relatedTaskId !== undefined && !text(value.relatedTaskId, 128)) ||
    (value.stage === "context-check" && !text(value.relatedTaskId, 128)) ||
    !Array.isArray(value.answers) || value.answers.length < 1 || value.answers.length > 12 ||
    !value.answers.every(answer => text(answer, 400) && normalizeSentenceResponse(answer).length > 0) ||
    !value.answers.includes(value.modelAnswer)) return false;
  return new Set(value.answers.map(answer => normalizeSentenceResponse(answer as string))).size === value.answers.length;
}
export function cloneSentenceVersion(value: SentenceVersion): SentenceVersion {
  if (!validSentenceVersion(value)) throw new Error("句子题目版本格式无法识别。");
  return { ...value, answers: [...value.answers] };
}
export const sentenceVersionFact = (value: SentenceVersion) => JSON.stringify([
  value.taskId, value.goalId, value.goalLabel, value.stage, value.relatedTaskId ?? null,
  value.sourceLessonId, value.original, value.translation, value.instruction,
  value.modelAnswer, value.answers, value.explanation,
]);
export function sentenceVersionId(value: SentenceVersion): string {
  if (!validSentenceVersion(value)) throw new Error("句子题目版本格式无法识别。");
  const serialized = sentenceVersionFact(value);
  let first = 0x811c9dc5, second = 0x9e3779b9;
  for (let index = 0; index < serialized.length; index++) {
    const code = serialized.charCodeAt(index);
    first = Math.imul(first ^ code, 0x01000193);
    second = Math.imul(second ^ code, 0x85ebca6b);
  }
  // Content locator, not a cryptographic signature. Full payloads are compared
  // before reuse, including when a state arrives from another device.
  return `se1-${(first >>> 0).toString(16).padStart(8, "0")}${(second >>> 0).toString(16).padStart(8, "0")}`;
}
export const sentenceAttemptFact = (event: SentenceAttempt) => JSON.stringify([
  event.id, event.at, event.versionId, event.text, event.assisted, event.check, event.elapsedMs,
]);
export function readSentenceStateStrict(raw: string | null): SentenceState {
  if (raw === null) return emptySentenceState();
  const fail = (): never => { throw new Error("句子表达记录格式无法识别，请先导出原始记录核对。"); };
  let value: unknown;
  try { value = JSON.parse(raw); } catch { return fail(); }
  if (!object(value) || !knownKeys(value, ["version", "versions", "attempts", "referenceViews"]) || value.version !== 1 || !object(value.versions) || !Array.isArray(value.attempts)) return fail();
  for (const [id, version] of Object.entries(value.versions)) {
    if (!validSentenceVersion(version) || !/^se1-[a-f0-9]{16}$/.test(id) || sentenceVersionId(version) !== id) return fail();
  }
  if (value.referenceViews !== undefined) {
    if (!object(value.referenceViews)) return fail();
    for (const [id, at] of Object.entries(value.referenceViews)) if (!Object.hasOwn(value.versions, id) || typeof at !== "string" || !Number.isFinite(Date.parse(at))) return fail();
  }
  const ids = new Map<string, string>();
  for (const event of value.attempts) {
    if (!object(event) || !knownKeys(event, ["id", "at", "versionId", "text", "assisted", "check", "elapsedMs"]) ||
      !text(event.id, 128) || typeof event.at !== "string" || !Number.isFinite(Date.parse(event.at)) ||
      typeof event.versionId !== "string" || !Object.prototype.hasOwnProperty.call(value.versions, event.versionId) ||
      !text(event.text, 400) || typeof event.assisted !== "boolean" ||
      !["matched", "needs-review"].includes(event.check as string) ||
      (event.elapsedMs !== null && (!Number.isInteger(event.elapsedMs) || (event.elapsedMs as number) < 0 || (event.elapsedMs as number) > 3600000))) return fail();
    const snapshot = value.versions[event.versionId] as unknown as SentenceVersion;
    if (sentenceCheck(snapshot, event.text) !== event.check) return fail();
    const fact = sentenceAttemptFact(event as unknown as SentenceAttempt);
    if (ids.has(event.id) && ids.get(event.id) !== fact) return fail();
    ids.set(event.id, fact);
  }
  return value as unknown as SentenceState;
}
export function recordSentenceAttempt(state: SentenceState, snapshot: SentenceVersion, event: SentenceAttempt): SentenceState {
  const version = cloneSentenceVersion(snapshot), id = sentenceVersionId(version);
  if (event.versionId !== id) throw new Error("句子题目版本与本次回答不一致。");
  if (state.versions[id] && sentenceVersionFact(state.versions[id]) !== sentenceVersionFact(version)) throw new Error("句子题目版本标识冲突。");
  const existing = state.attempts.find(previous => previous.id === event.id);
  if (existing && sentenceAttemptFact(existing) !== sentenceAttemptFact(event)) throw new Error("句子作答标识冲突，原记录未修改。");
  if (existing) return state;
  if (!event.assisted && sentenceReferenceRecent(state, id, Date.parse(event.at))) throw new Error("近期已看过这句参考，请保留帮助标记。");
  const next: SentenceState = { version: 1, versions: { ...state.versions, [id]: version }, attempts: [...state.attempts, { ...event }], referenceViews: { ...state.referenceViews, [id]: laterView(state.referenceViews?.[id], event.at) } };
  return readSentenceStateStrict(JSON.stringify(next));
}

const laterView = (before: string | undefined, after: string) => before && Date.parse(before) > Date.parse(after) ? before : after;
export function sentenceReferenceRecent(state: SentenceState, id: string, at: number): boolean {
  if (!Number.isFinite(at)) throw new Error("句子练习时间无效。");
  const latest = Math.max(state.referenceViews?.[id] ? Date.parse(state.referenceViews[id]) : -Infinity, ...state.attempts.filter(event => event.versionId === id).map(event => Date.parse(event.at)));
  return at - latest < 86400000;
}
export function recordSentenceReference(state: SentenceState, snapshot: SentenceVersion, at: string): SentenceState {
  const version = cloneSentenceVersion(snapshot), id = sentenceVersionId(version);
  if (state.versions[id] && sentenceVersionFact(state.versions[id]) !== sentenceVersionFact(version)) throw new Error("句子版本冲突。");
  return readSentenceStateStrict(JSON.stringify({ ...state, versions: { ...state.versions, [id]: version }, referenceViews: { ...state.referenceViews, [id]: laterView(state.referenceViews?.[id], at) } }));
}
export function mergeSentenceStates(base: SentenceState, local: SentenceState, remote: SentenceState): SentenceState {
  for (const branch of [local, remote]) {
    const ids = new Map(branch.attempts.map(event => [event.id, sentenceAttemptFact(event)]));
    for (const event of base.attempts) if (ids.get(event.id) !== sentenceAttemptFact(event)) throw new Error("句子作答修改或删除冲突。");
    for (const [id, version] of Object.entries(base.versions)) if (!branch.versions[id] || sentenceVersionFact(branch.versions[id]) !== sentenceVersionFact(version)) throw new Error("句子版本修改或删除冲突。");
    for (const [id, at] of Object.entries(base.referenceViews ?? {})) if (!branch.referenceViews?.[id] || Date.parse(branch.referenceViews[id]) < Date.parse(at)) throw new Error("句子参考记录回退冲突。");
  }
  const versions = new Map<string, SentenceVersion>(), events = new Map<string, SentenceAttempt>(), views: Record<string, string> = {};
  for (const branch of [local, remote]) {
    for (const [id, version] of Object.entries(branch.versions)) {
      if (versions.has(id) && sentenceVersionFact(versions.get(id)!) !== sentenceVersionFact(version)) throw new Error("句子版本冲突。");
      versions.set(id, cloneSentenceVersion(version));
    }
    for (const event of branch.attempts) {
      if (events.has(event.id) && sentenceAttemptFact(events.get(event.id)!) !== sentenceAttemptFact(event)) throw new Error("句子作答冲突。");
      events.set(event.id, { ...event });
    }
    for (const [id, at] of Object.entries(branch.referenceViews ?? {})) views[id] = laterView(views[id], at);
  }
  return readSentenceStateStrict(JSON.stringify({ version: 1, versions: Object.fromEntries([...versions].sort(([a], [b]) => a.localeCompare(b))), attempts: [...events.values()].sort((a,b) => Date.parse(a.at)-Date.parse(b.at)||a.id.localeCompare(b.id)), ...([local, remote].some(state => state.referenceViews !== undefined) ? { referenceViews: views } : {}) }));
}
