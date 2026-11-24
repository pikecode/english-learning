import { useEffect, useRef, useState } from "react";
import { confidenceLabels, latestReviewConfidence, type ReviewConfidence } from "../modules/learning/grammar-confidence";
import { newLearningId } from "../modules/learning/id";

export default function GrammarConfidence({ attemptId, index, events, onSave, saving }: {
  attemptId: string; index: number; events?: ReviewConfidence[];
  onSave: (event: ReviewConfidence) => Promise<boolean>; saving: boolean;
}) {
  const latest = latestReviewConfidence(events, attemptId, index);
  const pending = useRef<ReviewConfidence | null>(null), busy = useRef(false), alive = useRef(true);
  const [message, setMessage] = useState("");
  useEffect(() => { alive.current = true; return () => { alive.current = false; }; }, []);
  async function choose(value: 0 | 1 | 2) {
    if (busy.current || saving || latest?.[4] === value) return;
    busy.current = true;
    if (!pending.current || pending.current[4] !== value) pending.current = [newLearningId(), new Date().toISOString(), attemptId, index, value];
    setMessage("正在保存自评…");
    try {
      const saved = await onSave(pending.current);
      if (saved) pending.current = null;
      if (alive.current) setMessage(saved ? "自评已保存" : "这次自评未保存，再选一次可重试。");
    } finally { busy.current = false; }
  }
  return <details className="grammar-confidence"><summary>{latest ? `回顾自评：${confidenceLabels[latest[4]]}（可修改）` : "可选：回想当时有把握吗？"}</summary>
    <p>看过反馈后，回想答题时的感受。自评不改变分数和巩固阶段。</p>
    <div role="group" aria-label={`第${index + 1}题回顾自评`}>
      {([2, 1, 0] as const).map(value => <button key={value} type="button" disabled={saving || latest?.[4] === value} aria-pressed={latest?.[4] === value} onClick={() => void choose(value)}>{confidenceLabels[value]}</button>)}
    </div><p role="status">{message}</p>
  </details>;
}
