export type KnowledgeKind = "vocabulary" | "grammar" | "expression";
export type MasteryStage = "unseen" | "learning" | "reviewing" | "mastered";
export interface KnowledgePoint {
  id: string;
  title: string;
  kind: KnowledgeKind;
  prerequisiteIds: string[];
  curriculumVersion: string;
  targetExamYears: number[];
}
export interface LearningProgress {
  learnerId: string;
  knowledgePointId: string;
  stage: MasteryStage;
  nextReviewAt: string | null;
  lastPracticedAt: string | null;
}
