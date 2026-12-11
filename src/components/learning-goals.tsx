"use client";
import { useEffect, useState } from "react";
import { learningGoals, type GoalRow } from "../modules/learning/learning-goals";
import type { StudyDestination } from "../modules/learning/study-rhythm";
import StudyIcon, { type StudyIconName } from "./study-icons";

const domainMeta: Record<string, { icon: StudyIconName; destination: StudyDestination }> = {
  words: { icon: "words", destination: "words" },
  grammar: { icon: "grammar", destination: "grammar" },
  "word-form": { icon: "word-form", destination: "word-form" },
  sentences: { icon: "sentences", destination: "sentences" },
  listening: { icon: "course", destination: "course" },
  reading: { icon: "passages", destination: "skills" },
  cloze: { icon: "skills", destination: "skills" },
  "short-answer": { icon: "skills", destination: "skills" },
};

function GoalCard({ goal }: { goal: GoalRow }) {
  return (
    <article className="learning-goal-card" aria-label={`${goal.label}目标`}>
      <h3>{goal.label}</h3>
      <p>
        已练 {goal.attempted} / {goal.total} 个目标
      </p>
      <dl className="goal-evidence-counts">
        <div>
          <dt>未练</dt>
          <dd>{goal.unseen}</dd>
        </div>
        <div>
          <dt>待巩固或核对</dt>
          <dd>{goal.pending}</dd>
        </div>
        <div>
          <dt>借助帮助通过</dt>
          <dd>{goal.assisted}</dd>
        </div>
        <div>
          <dt>最近未看帮助通过</dt>
          <dd>{goal.independent}</dd>
        </div>
      </dl>
      <p className="scope-note">
        {goal.due
          ? `其中 ${goal.due} 个已到复习时间；到期数包含在上方目标中。`
          : "当前没有已到期的复习提醒。"}
      </p>
      {goal.attempted < goal.total ? (
        <div className="goal-segment">
          <p>下一小段：再练 {goal.segment.remaining} 个目标</p>
          <progress
            aria-label={`${goal.label}本段练习覆盖`}
            value={goal.segment.value}
            max={goal.segment.size}
          />
        </div>
      ) : (
        <p className="scope-note">当前目标都练过了，接下来复习薄弱点，再用新材料检验。</p>
      )}
      <small>{goal.note}</small>
    </article>
  );
}

export default function LearningGoals({
  active,
  onContinue,
  onStartDestination,
  simple = false,
}: {
  active: boolean;
  onContinue: () => void;
  onStartDestination?: (destination: StudyDestination) => void;
  simple?: boolean;
}) {
  const [value, setValue] = useState<ReturnType<typeof learningGoals> | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    if (!active) {
      setValue(null);
      setFailed(false);
      return;
    }
    const refresh = () => {
      try {
        setValue(learningGoals(localStorage, Date.now()));
        setFailed(false);
      } catch {
        setValue(null);
        setFailed(true);
      }
    };
    refresh();
    const timer = setInterval(refresh, 60000);
    window.addEventListener("storage", refresh);
    window.addEventListener("english-learning-change", refresh);
    window.addEventListener("focus", refresh);
    return () => {
      clearInterval(timer);
      window.removeEventListener("storage", refresh);
      window.removeEventListener("english-learning-change", refresh);
      window.removeEventListener("focus", refresh);
    };
  }, [active]);

  if (!active) return null;

  if (simple) {
    const practicedCount = value ? value.rows.filter((r) => r.attempted > 0).length : 0;
    const sortedRows = value
      ? [...value.rows].sort((a, b) => {
          const aScore = a.independent * 1000 + a.attempted;
          const bScore = b.independent * 1000 + b.attempted;
          return bScore - aScore;
        })
      : [];

    return (
      <section className="goal-panel learning-goals progress-summary" aria-label="当前课程目标">
        <div className="cap-section-head">
          <div>
            <h2>专项能力成长条</h2>
            <p className="progress-today">
              {value ? (
                <>
                  今天已练 <strong>{value.completedToday}</strong> / {value.totalToday} 项
                  {practicedCount > 0
                    ? ` · 已点亮 ${practicedCount}/${value.rows.length} 个专项`
                    : " · 练完 1 项即刻点亮成长条"}
                </>
              ) : (
                "正在汇总专项成长…"
              )}
            </p>
          </div>
        </div>

        {failed ? (
          <p role="alert">进度暂不可读取，原记录保留。请在账号的数据与备份中核对。</p>
        ) : !value ? (
          <p role="status">正在读取学习记录…</p>
        ) : (
          <>
            <div className="cap-legend" aria-hidden="true">
              <span>
                <i className="cap-swatch is-independent" />
                独立通过
              </span>
              <span>
                <i className="cap-swatch is-attempted" />
                已练习覆盖
              </span>
            </div>

            <ul className="cap-bar-list">
              {sortedRows.map((row) => {
                const meta = domainMeta[row.id] ?? { icon: "skills" as StudyIconName, destination: "skills" as StudyDestination };
                const attemptedPct =
                  row.attempted > 0
                    ? Math.max(6, Math.min(100, Math.round((row.attempted / Math.max(1, row.total)) * 100)))
                    : 0;
                const independentPct =
                  row.independent > 0
                    ? Math.max(6, Math.min(100, Math.round((row.independent / Math.max(1, row.total)) * 100)))
                    : 0;
                const lit = row.attempted > 0;

                return (
                  <li key={row.id} className={`cap-bar-row${lit ? " is-lit" : ""}`}>
                    <div className="cap-row-top">
                      <span className="cap-row-label">
                        <span className="cap-row-icon">
                          <StudyIcon name={meta.icon} size={15} />
                        </span>
                        <strong>{row.label}</strong>
                      </span>
                      <span className="cap-row-stat">
                        {row.independent > 0 ? (
                          <em className="cap-pill is-gold">独立 {row.independent}</em>
                        ) : lit ? (
                          <em className="cap-pill is-teal">
                            已练 {row.attempted}/{row.total}
                          </em>
                        ) : (
                          <em className="cap-pill is-idle">0/{row.total}</em>
                        )}
                        {onStartDestination && (
                          <button
                            type="button"
                            className="cap-go-btn"
                            onClick={() => onStartDestination(meta.destination)}
                          >
                            {lit ? "继续" : "点亮"}
                          </button>
                        )}
                      </span>
                    </div>

                    <div
                      className="cap-dual-track"
                      role="progressbar"
                      aria-label={`${row.label}练习覆盖 ${row.attempted} / ${row.total}`}
                      aria-valuenow={row.attempted}
                      aria-valuemin={0}
                      aria-valuemax={row.total}
                    >
                      {attemptedPct > 0 && (
                        <span
                          className="cap-dual-attempted"
                          style={{ width: `${attemptedPct}%` }}
                        />
                      )}
                      {independentPct > 0 && (
                        <span
                          className="cap-dual-independent"
                          style={{ width: `${independentPct}%` }}
                        />
                      )}
                    </div>

                    <p className="cap-row-detail">
                      {lit
                        ? `练过 ${row.attempted}/${row.total} · 独立通过 ${row.independent} · 借助帮助 ${row.assisted} · 待巩固 ${row.pending}`
                        : `共 ${row.total} 项 · 完成第 1 项即点亮此专项`}
                    </p>
                  </li>
                );
              })}
            </ul>

            <small className="cap-honest-note">
              练过和独立通过分开显示；长期掌握还需间隔复测，不把不同专项强行合成为单一“掌握率”。
            </small>

            <button className="course-primary cap-continue-btn" onClick={onContinue}>
              继续今天的学习
            </button>

            {value.preferenceNotice && <p role="status">{value.preferenceNotice}</p>}

            <details className="cap-details">
              <summary>查看完整范围与证据</summary>
              <p>当前练习库不等于完整考试范围，不合成全科掌握率。</p>
              <div className="learning-goals-grid">
                {value.rows.map((goal) => (
                  <GoalCard key={goal.id} goal={goal} />
                ))}
              </div>
              <ul>
                {value.participation.map((item) => (
                  <li key={item.id}>
                    {item.label}：{item.count} / {item.total}。{item.note}
                  </li>
                ))}
              </ul>
            </details>
          </>
        )}
      </section>
    );
  }

  return (
    <section className="goal-panel learning-goals" aria-label="当前课程目标">
      <h2>我走到哪一步了</h2>
      <p>已练、借助帮助和未看帮助通过，分别记录。</p>
      {failed ? (
        <p role="alert">
          目标进度暂时无法读取，请先在学习数据与备份中核对记录。原始数据未修改，修复后会重新读取。
        </p>
      ) : !value ? (
        <p role="status">正在读取目标进度…</p>
      ) : (
        <>
          <div className="goals-next-step">
            <p className="eyebrow">先看离你更近的一步</p>
            <h3>{value.next ? `下一步：${value.next.title}` : "今天安排的领域都留下记录了"}</h3>
            <button onClick={onContinue}>回到今日安排</button>
            <p>{value.next ? value.next.evidence : "可以休息了，之后再按安排复习。"}</p>
            <small>
              当前约{value.budget}分钟安排 · 今天已有记录 {value.completedToday} / {value.totalToday} 项
            </small>
            {value.preferenceNotice && <p role="status">{value.preferenceNotice}</p>}
          </div>
          <p className="scope-note">
            各类单位不同，不合成中考掌握百分比；当前题库也不等于完整年度考试范围。
          </p>
          <div className="learning-goals-grid">
            {value.rows.slice(0, 4).map((goal) => (
              <GoalCard key={goal.id} goal={goal} />
            ))}
          </div>
          <details className="goals-more">
            <summary>再看词卡、词汇应用和简答目标</summary>
            <div className="learning-goals-grid">
              {value.rows.slice(4).map((goal) => (
                <GoalCard key={goal.id} goal={goal} />
              ))}
            </div>
          </details>
          <details className="goals-more">
            <summary>看看听读、写作与口头练习记录</summary>
            <ul>
              {value.participation.map((item) => (
                <li key={item.id}>
                  <strong>
                    {item.label}：{item.count} / {item.total}
                  </strong>
                  <p>{item.note}</p>
                </li>
              ))}
            </ul>
            <small>这些是实际练习或自报记录，不计入上方未看帮助通过。</small>
          </details>
        </>
      )}
    </section>
  );
}
