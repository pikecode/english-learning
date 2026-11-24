export type SkillKind = "listening" | "reading" | "writing" | "short-answer" | "cloze" | "word-form" | "oral-response";
export interface SkillRecord {
  id: string;
  taskId?: string;
  questionId?: string;
  roundId?: string;
  answerCheck?: "matched" | "needs-review";
  kind: SkillKind;
  at: string;
  correct: boolean | null;
  assisted: boolean;
  text?: string;
  wordCount?: number;
  selfReported?: boolean;
  practiceSeconds?: number;
  contentChecklist?: boolean[];
}
export function readSkillRecords(raw: string | null): SkillRecord[] {
  try {
    const value = JSON.parse(raw ?? "[]");
    if (!Array.isArray(value)) return [];
    return value.filter(
      (item) =>
        item &&
        ["listening", "reading", "writing", "short-answer", "cloze", "word-form", "oral-response"].includes(item.kind) &&
        typeof item.id === "string" && item.id.length > 0 &&
        (item.taskId === undefined || typeof item.taskId === "string") &&
        typeof item.at === "string" && Number.isFinite(Date.parse(item.at)) &&
        (item.correct === null || typeof item.correct === "boolean") &&
        typeof item.assisted === "boolean" &&
        (item.kind !== "short-answer" || (
          typeof item.taskId === "string" && item.taskId.length > 0 &&
          typeof item.questionId === "string" && item.questionId.length > 0 &&
          typeof item.roundId === "string" && item.roundId.length > 0 &&
          typeof item.text === "string" && item.text.trim().length > 0 && item.text.length <= 400 &&
          ((item.answerCheck === "matched" && item.correct === true) || (item.answerCheck === "needs-review" && item.correct === null))
        )) &&
        ((item.kind !== "cloze" && item.kind !== "word-form") || (typeof item.taskId === "string" && item.taskId.length > 0 && typeof item.text === "string" && item.text.trim().length > 0 && item.text.length <= 100 && typeof item.correct === "boolean")) &&
        (item.kind !== "oral-response" || (typeof item.taskId === "string" && item.taskId.length > 0 && item.selfReported === true && item.correct === null && Number.isInteger(item.practiceSeconds) && item.practiceSeconds >= 0 && item.practiceSeconds <= 600 && Array.isArray(item.contentChecklist) && item.contentChecklist.length === 3 && (item.text === undefined || (typeof item.text === "string" && item.text.length <= 400)))) &&
        (item.text === undefined || typeof item.text === "string") &&
        (item.contentChecklist === undefined ||
          (Array.isArray(item.contentChecklist) &&
            item.contentChecklist.length === 3 &&
            item.contentChecklist.every(
              (checked: unknown) => typeof checked === "boolean",
            ))),
    );
  } catch {
    return [];
  }
}

const stableSkillRecord = (item: SkillRecord) => JSON.stringify(Object.fromEntries(Object.entries(item).filter(([, value]) => value !== undefined).sort(([a], [b]) => a.localeCompare(b))));
export function readSkillRecordsStrict(raw: string | null): SkillRecord[] {
  let original: unknown;
  try { original = JSON.parse(raw ?? "[]"); }
  catch { throw new Error("训练记录格式异常，请先导出原始记录核对。"); }
  const latest = readSkillRecords(raw);
  if (!Array.isArray(original) || latest.length !== original.length)
    throw new Error("训练记录含无法识别的内容，请先导出原始记录核对。");
  const seen = new Map<string, string>();
  for (const item of latest) {
    const fact = stableSkillRecord(item), previous = seen.get(item.id);
    if (previous !== undefined && previous !== fact)
      throw new Error("训练记录存在同一标识的不同内容，请先导出原始记录核对。");
    seen.set(item.id, fact);
  }
  return latest;
}

export function appendSkillRecord(raw: string | null, record: SkillRecord): SkillRecord[] {
  const latest = readSkillRecordsStrict(raw);
  if (readSkillRecordsStrict(JSON.stringify([record])).length !== 1) throw Error("Invalid training record");
  const existing = latest.find(item => item.id === record.id);
  if (existing && stableSkillRecord(existing) !== stableSkillRecord(record)) throw Error("Conflicting submission");
  return existing ? latest : [...latest, record];
}

export function latestSkillRecords(records: readonly SkillRecord[], kind: SkillKind) {
  const latest = new Map<string, SkillRecord>();
  for (const record of records) {
    if (record.kind !== kind || !record.taskId) continue;
    const previous = latest.get(record.taskId);
    const time = Date.parse(record.at), previousTime = previous ? Date.parse(previous.at) : -Infinity;
    const strength = (item: SkillRecord) => item.correct !== true ? 0 : item.assisted ? 1 : 2;
    // Concurrent device submissions can share a timestamp. Do not hide assisted
    // or incorrect evidence based on whichever device's array happened to arrive last.
    if (!previous || time > previousTime || (time === previousTime && (
      strength(record) < strength(previous) || (strength(record) === strength(previous) && record.id > previous.id)
    ))) latest.set(record.taskId, record);
  }
  return latest;
}

export function nextSkillTaskIndex(records: readonly SkillRecord[], kind: SkillKind, tasks: readonly { id: string }[]): number {
  if (!tasks.length) return 0;
  const attempts = records.filter(record => record.kind === kind);
  if (attempts.every(record => !record.taskId)) return attempts.length % tasks.length;
  const latest = new Map<string, number>();
  for (const record of attempts) if (record.taskId) latest.set(record.taskId, Math.max(latest.get(record.taskId) ?? -Infinity, Date.parse(record.at)));
  const unseen = tasks.findIndex(task => !latest.has(task.id));
  if (unseen !== -1) return unseen;
  return tasks.reduce((oldest, task, index) => latest.get(task.id)! < latest.get(tasks[oldest].id)! ? index : oldest, 0);
}
