import type { DailyBudget } from "./daily-plan";
export function dailyBudgetPreferenceKey(owner: string): string {
  if (!owner) throw new Error("学习身份不可用。");
  return `english-daily-budget-v1:${encodeURIComponent(owner)}`;
}
export function readDailyBudgetPreference(raw: string | null): DailyBudget {
  if (raw === null) return 20;
  const value = JSON.parse(raw);
  if (!value || value.version !== 1 || ![20, 30, 45].includes(value.budget)) throw new Error("时长设置无法识别。");
  return value.budget;
}
