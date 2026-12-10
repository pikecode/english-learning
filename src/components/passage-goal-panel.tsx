"use client";
import { passages, type Passage, type PassageState } from "../modules/learning/passages";
import type { VocabularyProfile } from "../modules/learning/vocabulary-profile";

export default function PassageGoalPanel({
  passage,
  view,
  progressError,
  saved,
  checkHistory,
  vocabulary,
}: {
  passage: Passage | undefined;
  view: "learn" | "progress";
  progressError: boolean;
  saved: PassageState;
  checkHistory: { passageId: string; at: string; firstCorrect: boolean }[];
  vocabulary: VocabularyProfile;
}) {
  const goalPassages = passage ? [passage] : passages;
  const goalItems = goalPassages.map((item) => {
    const record = saved[item.id];
    const independent = item.sentences.filter(
      (_, i) => record?.recalled[i] === "independent",
    ).length;
    const checked = checkHistory.some(
      (event) => event.passageId === item.id && event.firstCorrect,
    );
    const steps = [
      {
        name: "完整听读",
        done: item.sentences.every((_, i) => record?.listened.includes(i)),
      },
      {
        name: "逐句跟读",
        done: item.sentences.every((_, i) => record?.followed.includes(i)),
      },
      { name: "自评独立背诵", done: independent === item.sentences.length },
      { name: "完成换词", done: Boolean(record?.transfer) },
      { name: "新句理解首答正确", done: checked },
    ];
    return {
      passage: item,
      independent,
      steps,
      next: steps.find((step) => !step.done)?.name,
    };
  });
  const goalDone = goalItems.reduce(
    (sum, item) => sum + item.steps.filter((step) => step.done).length,
    0,
  );
  const goalTotal = goalItems.length * 5;

  return (
    <details
      className="goal-panel"
      hidden={progressError || (!passage && view !== "progress")}
      open={false}
      key={passage?.id ?? "overview"}
    >
      <summary>
        {passage
          ? `本篇目标 · 已完成 ${goalDone} / ${goalTotal} 项`
          : `当前课程目标 · 已完成 ${goalDone} / ${goalTotal} 项`}
      </summary>
      <div aria-label="目标与学习证据">
        <div className="section-title">
          <div>
            <h3>{passage ? "这篇短文，我走到哪了" : "距离当前课程目标"}</h3>
            <p>
              已达成 {goalDone} / {goalTotal} 项阶段目标，还差{" "}
              {goalTotal - goalDone} 项。
            </p>
          </div>
        </div>
        <progress
          aria-label="课程阶段目标完成情况"
          value={goalDone}
          max={goalTotal}
        />
        <div className="goal-grid">
          {goalItems.map((item) => (
            <div className="goal-card" key={item.passage.id}>
              <h3>{item.passage.title}</h3>
              <p>目标能力 · {item.passage.goal}</p>
              <ul>
                {item.steps.map((step) => (
                  <li key={step.name}>
                    <span className={step.done ? "goal-done" : ""}>
                      {step.done ? "✓ 已达成" : "待完成"}
                    </span>{" "}
                    {step.name}
                  </li>
                ))}
              </ul>
              <p>
                已自评独立背出 {item.independent} /{" "}
                {item.passage.sentences.length} 句
              </p>
              <p className="goal-next">
                {item.next
                  ? `下一小步 · ${item.next}`
                  : "阶段目标已达成，隔天再检查记忆。"}
              </p>
              {(saved[item.passage.id]?.transfer ||
                saved[item.passage.id]?.transferHelpUsed) && (
                <small>
                  {saved[item.passage.id]?.transferHelpUsed === true
                    ? "换词练习 · 用过提示"
                    : saved[item.passage.id]?.transferHelpUsed === false
                      ? "换词练习 · 未使用额外提示"
                      : "换词练习 · 旧记录未区分提示"}
                </small>
              )}
            </div>
          ))}
        </div>
        <details className="learning-help">
          <summary>查看目标词和中考目标覆盖</summary>
          <p>
            词汇画像 · 自评认识{" "}
            {
              Object.values(vocabulary).filter((w) => w.status === "self-known")
                .length
            }{" "}
            个，通过词义检查{" "}
            {
              Object.values(vocabulary).filter((w) => w.status === "checked")
                .length
            }{" "}
            个，学习中{" "}
            {
              Object.values(vocabulary).filter((w) => w.status === "learning")
                .length
            }{" "}
            个。
          </p>
          <p>
            本阶段接触的目标词 ·{" "}
            {goalPassages
              .flatMap((item) => item.words.map((word) => word.word))
              .join("、")}
          </p>
          <p>
            当前内容覆盖基础词汇、简单句理解和口头练习。每个单词的独立掌握程度仍需专项检查。
          </p>
          <p>
            完整中考目标还包括词汇语法体系、听说、阅读和写作。完整内容清单及能力测评接入后，再显示各领域的目标差距。
          </p>
        </details>
        <small>
          阶段目标依据本应用记录计算。跟读和背诵采用自评，理解检查采用题目作答。中考整体掌握比例尚待完整范围核验。
        </small>
      </div>
    </details>
  );
}
