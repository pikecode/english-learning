import { lessons } from "./content";
export const learningRoutes = [
  { id: "notice-time", label: "通知时间变化", description: "一节完整的听力能力课" },
  { id: "balanced", label: "综合巩固", description: "按记录安排词、句和应用" },
  { id: "vocabulary", label: "单词不熟", description: "先认词，再放回句子" },
  { id: "grammar", label: "语法易错", description: "选择知识点，针对练习" },
  { id: "listening", label: "听力跟不上", description: "听清信息，再核对原文" },
  { id: "reading", label: "阅读看不懂", description: "理解语境，寻找答案依据" },
  { id: "writing", label: "句子写不出", description: "从整句表达进入短写作" },
] as const;
export type LearningFocus = typeof learningRoutes[number]["id"];
export type LearningRoute = { version: 1; focus: LearningFocus; lessonId: string | null };
export const defaultLearningRoute: LearningRoute = { version: 1, focus: "notice-time", lessonId: null };
export function learningRouteKey(owner: string) {
  if (!owner) throw new Error("学习身份不可用。");
  return `english-learning-route-v1:${encodeURIComponent(owner)}`;
}
export function readLearningRoute(raw: string | null): LearningRoute {
  if (raw === null) return { ...defaultLearningRoute };
  const value = JSON.parse(raw);
  if (!value || value.version !== 1 || !learningRoutes.some(route => route.id === value.focus) ||
      (value.lessonId !== null && (typeof value.lessonId !== "string" || !lessons.some(lesson => lesson.id === value.lessonId))) ||
      (value.focus !== "grammar" && value.lessonId !== null)) throw new Error("学习重点设置无法识别。");
  return { version: 1, focus: value.focus, lessonId: value.lessonId };
}
