import content from "./oral-response-content.json";
import type { SkillRecord } from "./skills";
export const oralResponseTasks = content.tasks;
export function oralResponseGoals(records: readonly SkillRecord[]) {
  return oralResponseTasks.map(task => {
    const latest = records.filter(record => record.kind === "oral-response" && record.selfReported === true && record.taskId === task.id)
      .sort((a, b) => Date.parse(b.at) - Date.parse(a.at)
        || Number(b.assisted) - Number(a.assisted)
        || (a.contentChecklist?.filter(Boolean).length ?? 0) - (b.contentChecklist?.filter(Boolean).length ?? 0)
        || b.id.localeCompare(a.id))[0];
    return { id: task.id, title: task.title, attempted: !!latest, assisted: latest?.assisted === true,
      checked: latest?.contentChecklist?.filter(Boolean).length ?? 0,
      remaining: latest ? task.checklist.filter((_, index) => !latest.contentChecklist?.[index]) : [] };
  });
}
export function oralResponseProgress(records: readonly SkillRecord[]) {
  const known = new Set(oralResponseTasks.map(task => task.id));
  return { total: known.size, attempted: new Set(records.filter(record => record.kind === "oral-response" && record.selfReported === true && record.taskId && known.has(record.taskId)).map(record => record.taskId)).size };
}
