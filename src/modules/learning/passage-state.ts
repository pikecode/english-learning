import { passageMeta } from "./catalog-meta";

export interface PassageProgress {
  listened: number[];
  followed: number[];
  recalled: Record<string, "hinted" | "independent">;
  transfer: boolean;
  transferHelpUsed?: boolean;
  updatedAt: string;
  dueAt: string | null;
}

export type PassageState = Record<string, PassageProgress>;

export const newPassageProgress = (): PassageProgress => ({
  listened: [],
  followed: [],
  recalled: {},
  transfer: false,
  updatedAt: new Date().toISOString(),
  dueAt: null,
});

export function readPassageState(raw: string | null): PassageState {
  try {
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    if (
      parsed.version !== 1 ||
      !parsed.progress ||
      typeof parsed.progress !== "object"
    )
      return {};
    const result: PassageState = {};
    for (const passage of passageMeta) {
      const value = parsed.progress[passage.id];
      if (!value) continue;
      const validIndices = (items: unknown): items is number[] =>
        Array.isArray(items) &&
        items.every(
          (i) => Number.isInteger(i) && i >= 0 && i < passage.sentenceCount,
        );
      if (
        !validIndices(value.listened) ||
        !validIndices(value.followed) ||
        !value.recalled ||
        typeof value.recalled !== "object" ||
        typeof value.transfer !== "boolean" ||
        (value.transferHelpUsed !== undefined &&
          (typeof value.transferHelpUsed !== "boolean" ||
            (value.transferHelpUsed === false && !value.transfer))) ||
        !Number.isFinite(Date.parse(value.updatedAt)) ||
        !(value.dueAt === null || Number.isFinite(Date.parse(value.dueAt)))
      )
        continue;
      const validRecall = Object.entries(value.recalled).every(
        ([key, status]) =>
          /^\d+$/.test(key) &&
          Number(key) < passage.sentenceCount &&
          ["hinted", "independent"].includes(String(status)),
      );
      if (validRecall) result[passage.id] = value;
    }
    return result;
  } catch {
    return {};
  }
}

export function readPassageStateStrict(raw: string | null): PassageState {
  if (raw === null) return {};
  let value;
  try {
    value = JSON.parse(raw);
  } catch {
    throw new Error("短文记录格式异常，请先导出备份核对。");
  }
  if (
    !value ||
    value.version !== 1 ||
    !value.progress ||
    typeof value.progress !== "object" ||
    Array.isArray(value.progress)
  )
    throw new Error("短文记录格式异常，请先导出备份核对。");
  const loaded = readPassageState(raw);
  if (Object.keys(loaded).length !== Object.keys(value.progress).length)
    throw new Error("短文记录含无法识别的内容，请先导出备份核对。");
  return loaded;
}
