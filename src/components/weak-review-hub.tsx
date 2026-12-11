"use client";
import { useEffect, useState } from "react";
import {
  weakReviewSummary,
  type WeakReviewSummary,
} from "../modules/learning/weak-review";
import type { SkillKind } from "../modules/learning/skills";
import StudyIcon from "./study-icons";

export default function WeakReviewHub({
  active,
  revision,
  onStartWords,
  onStartGrammar,
  onStartSkill,
  onStartSentences,
}: {
  active: boolean;
  revision: number;
  onStartWords: () => void;
  onStartGrammar: (lessonId: string) => void;
  onStartSkill: (kind: SkillKind) => void;
  onStartSentences: () => void;
}) {
  const [summary, setSummary] = useState<WeakReviewSummary | null>(null);

  useEffect(() => {
    if (!active) return;
    const refresh = () => {
      try {
        setSummary(weakReviewSummary(localStorage, Date.now()));
      } catch {
        setSummary(null);
      }
    };
    refresh();
    window.addEventListener("storage", refresh);
    window.addEventListener("english-learning-change", refresh);
    return () => {
      window.removeEventListener("storage", refresh);
      window.removeEventListener("english-learning-change", refresh);
    };
  }, [active, revision]);

  if (!active || !summary || summary.totalItems === 0) return null;

  return (
    <section className="goal-panel weak-review-hub" aria-label="薄弱项一键巩固">
      <div className="weak-hub-head">
        <span className="weak-hub-icon" aria-hidden="true">
          <StudyIcon name="shield" size={18} />
        </span>
        <div>
          <h2>攻克薄弱项 · 逐个击破</h2>
          <p className="scope-note">
            仅按真实错答、帮助与到期记录汇总；点一项直接重练，练稳即清零。
          </p>
        </div>
        <span className="weak-hub-count">{summary.totalItems} 项</span>
      </div>
      <div className="weak-review-actions">
        {summary.weakWords > 0 && (
          <button className="weak-review-item" onClick={onStartWords}>
            <span>
              <strong>词卡巩固</strong>
              <small>
                {summary.dueWords > 0
                  ? `${summary.dueWords} 词已到期，共 ${summary.weakWords} 词待巩固`
                  : `${summary.weakWords} 词等待独立检查`}
              </small>
            </span>
            <span className="weak-review-go" aria-hidden="true">
              去巩固 →
            </span>
          </button>
        )}
        {summary.grammarItems.slice(0, 3).map((item) => (
          <button
            key={item.lessonId}
            className="weak-review-item"
            onClick={() => onStartGrammar(item.lessonId)}
          >
            <span>
              <strong>语法 · {item.title}</strong>
              <small>{item.due ? "已到期复测" : "上次答错或借助了帮助"}</small>
            </span>
            <span className="weak-review-go" aria-hidden="true">
              重练 →
            </span>
          </button>
        ))}
        {summary.skillGroups.map((group) => (
          <button
            key={group.kind}
            className="weak-review-item"
            onClick={() => onStartSkill(group.kind)}
          >
            <span>
              <strong>{group.label}巩固</strong>
              <small>
                {group.dueCount > 0
                  ? `${group.dueCount} 项已到期，共 ${group.count} 项待巩固`
                  : `${group.count} 项曾答错或借助帮助`}
              </small>
            </span>
            <span className="weak-review-go" aria-hidden="true">
              去练 →
            </span>
          </button>
        ))}
        {summary.weakSentences > 0 && (
          <button className="weak-review-item" onClick={onStartSentences}>
            <span>
              <strong>整句表达巩固</strong>
              <small>{summary.weakSentences} 句待核对或借助帮助</small>
            </span>
            <span className="weak-review-go" aria-hidden="true">
              重练 →
            </span>
          </button>
        )}
      </div>
    </section>
  );
}
