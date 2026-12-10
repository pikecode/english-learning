"use client";
import WritingStarter from "./writing-starter";
import { WritingSavedReview, WritingVersionHistory } from "./writing-review";
import type { SkillRecord } from "../modules/learning/skills";
import type { writingTasks } from "../modules/learning/skill-content";

type WritingTask = (typeof writingTasks)[number];

export default function SkillsWritingStage({
  task,
  records,
  expectedOwner,
  latestWriting,
  draftRestored,
  writing,
  wordCount,
  covered,
  saving,
  isSavedCurrent,
  onRestoreDraft,
  onMarkHelp,
  onAddStarterLine,
  onChangeWriting,
  onToggleCovered,
  onSaveWriting,
}: {
  task: WritingTask;
  records: SkillRecord[];
  expectedOwner: string;
  latestWriting: SkillRecord | undefined;
  draftRestored: boolean;
  writing: string;
  wordCount: number;
  covered: boolean[];
  saving: boolean;
  isSavedCurrent: boolean;
  onRestoreDraft: () => void;
  onMarkHelp: () => void;
  onAddStarterLine: (sentence: string) => void;
  onChangeWriting: (value: string) => void;
  onToggleCovered: (index: number, checked: boolean) => void;
  onSaveWriting: () => void;
}) {
  return (
    <>
      <h2>{task.title}</h2>
      <p>{task.prompt}</p>
      {latestWriting && !draftRestored && !writing.trim() && (
        <button className="text-button" onClick={onRestoreDraft}>
          接着最近一次草稿写
        </button>
      )}
      <details
        hidden={saving}
        className="learning-help"
        onToggle={(event) => {
          if (event.currentTarget.open) onMarkHelp();
        }}
      >
        <summary>需要帮助，看看句子支架</summary>
        <p>先选合适的句子，再把省略号换成你自己的内容。</p>
        <WritingStarter
          lines={task.supportLines}
          disabled={saving}
          onAdd={onAddStarterLine}
        />
      </details>
      {draftRestored && (
        <p className="scope-note">
          恢复旧稿后，请重新核对内容要点；原有辅助标记会保留。
        </p>
      )}
      <p className="scope-note">先写一两句也可以保存，再慢慢补充。</p>
      <label className="skills-writing-label" htmlFor="writing-draft">
        我的英文消息
      </label>
      <textarea
        disabled={saving}
        id="writing-draft"
        rows={7}
        value={writing}
        onChange={(event) => onChangeWriting(event.target.value)}
        placeholder="Hi Alex, ..."
      />
      <p className="scope-note">{wordCount} 词 · 练习目标 30～50 词</p>
      <fieldset className="skills-writing-checklist" disabled={saving}>
        <legend>写完后，自己检查内容</legend>
        {task.checklist.map((text, i) => (
          <label key={text}>
            <input
              type="checkbox"
              checked={covered[i]}
              onChange={(event) => onToggleCovered(i, event.target.checked)}
            />
            <span>{text}</span>
          </label>
        ))}
      </fieldset>
      <button
        className="course-primary"
        disabled={saving || !writing.trim() || isSavedCurrent}
        onClick={onSaveWriting}
      >
        保存这一版
      </button>

      {isSavedCurrent && (
        <div className="feedback">
          <h3>这一版留下来了</h3>
          <p>
            {wordCount >= 30 && wordCount <= 50
              ? "词数达到本次练习范围。"
              : "可以继续调整到 30～50 词。"}{" "}
            你自评完成了 {covered.filter(Boolean).length} / 3 个内容要点。
          </p>
          <small>这些检查尚未评价语法准确性和表达质量。</small>
          <WritingSavedReview
            text={writing}
            checklist={covered}
            prompts={task.checklist}
            onRevise={() => {
              const input = document.getElementById("writing-draft");
              input?.focus();
              input?.scrollIntoView({ block: "center" });
            }}
          />
        </div>
      )}
      <WritingVersionHistory
        key={task.id}
        records={records}
        taskId={task.id}
        expectedOwner={expectedOwner}
      />
    </>
  );
}
