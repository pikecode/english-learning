"use client";
import { useEffect, useState } from "react";
import { learningGoals, type GoalRow } from "../modules/learning/learning-goals";
function GoalCard({ goal }: { goal: GoalRow }) {
  return <article className="learning-goal-card" aria-label={`${goal.label}目标`}>
    <h3>{goal.label}</h3><p>已练 {goal.attempted} / {goal.total} 个目标</p>
    <dl className="goal-evidence-counts"><div><dt>未练</dt><dd>{goal.unseen}</dd></div><div><dt>待巩固或核对</dt><dd>{goal.pending}</dd></div><div><dt>借助帮助通过</dt><dd>{goal.assisted}</dd></div><div><dt>最近未看帮助通过</dt><dd>{goal.independent}</dd></div></dl>
    <p className="scope-note">{goal.due ? `其中 ${goal.due} 个已到复习时间；到期数包含在上方目标中。` : "当前没有已到期的复习提醒。"}</p>
    {goal.attempted < goal.total ? <div className="goal-segment"><p>下一小段：再练 {goal.segment.remaining} 个目标</p><progress aria-label={`${goal.label}本段练习覆盖`} value={goal.segment.value} max={goal.segment.size} /></div> : <p className="scope-note">当前目标都练过了，接下来复习薄弱点，再用新材料检验。</p>}
    <small>{goal.note}</small>
  </article>;
}
export default function LearningGoals({ active, onContinue, simple = false }: { active: boolean; onContinue: () => void; simple?: boolean }) {
  const [value,setValue]=useState<ReturnType<typeof learningGoals>|null>(null),[failed,setFailed]=useState(false);
  useEffect(()=>{
    if(!active){setValue(null);setFailed(false);return;}
    const refresh=()=>{try{setValue(learningGoals(localStorage,Date.now()));setFailed(false);}catch{setValue(null);setFailed(true);}};
    refresh();const timer=setInterval(refresh,60000);
    window.addEventListener("storage",refresh);window.addEventListener("english-learning-change",refresh);window.addEventListener("focus",refresh);
    return()=>{clearInterval(timer);window.removeEventListener("storage",refresh);window.removeEventListener("english-learning-change",refresh);window.removeEventListener("focus",refresh);};
  },[active]);
  if(!active)return null;
  if(simple) return <section className="goal-panel learning-goals progress-summary" aria-label="当前课程目标"><h2>学习记录</h2>
    {failed ? <p role="alert">进度暂不可读取，原记录保留。请在账号的数据与备份中核对。</p> : !value ? <p role="status">正在读取学习记录…</p> : <>
      <p className="progress-today">今天练过 <strong>{value.completedToday}</strong> / {value.totalToday} 项</p>
      {value.rows.some(row=>row.attempted>0) ? <ul className="progress-domain-list">{value.rows.filter(row=>row.attempted>0).map(row=><li key={row.id}><div><strong>{row.label}</strong><span>练过 {row.attempted} / {row.total}</span></div><progress value={row.attempted} max={row.total} aria-label={`${row.label}练习覆盖`} /><p>独立通过 {row.independent} · 借助帮助 {row.assisted} · 待巩固 {row.pending}</p></li>)}</ul> : <p>完成一次练习后，这里会显示你的变化。</p>}
      <small>练过和独立通过分开记录；长期掌握还需要复测。</small>
      <button onClick={onContinue}>继续今天的学习</button>
      {value.preferenceNotice && <p role="status">{value.preferenceNotice}</p>}
      <details><summary>查看完整范围与证据</summary><p>当前练习库不等于完整考试范围，不合成全科掌握率。</p><div className="learning-goals-grid">{value.rows.map(goal=><GoalCard key={goal.id} goal={goal} />)}</div><ul>{value.participation.map(item=><li key={item.id}>{item.label}：{item.count} / {item.total}。{item.note}</li>)}</ul></details>
    </>}
  </section>;
  return <section className="goal-panel learning-goals" aria-label="当前课程目标">
    <h2>我走到哪一步了</h2>
    <p>已练、借助帮助和未看帮助通过，分别记录。</p>
    {failed ? <p role="alert">目标进度暂时无法读取，请先在学习数据与备份中核对记录。原始数据未修改，修复后会重新读取。</p> : !value ? <p role="status">正在读取目标进度…</p> : <>
      <div className="goals-next-step"><p className="eyebrow">先看离你更近的一步</p><h3>{value.next ? `下一步：${value.next.title}` : "今天安排的领域都留下记录了"}</h3><button onClick={onContinue}>回到今日安排</button><p>{value.next ? value.next.evidence : "可以休息了，之后再按安排复习。"}</p><small>当前约{value.budget}分钟安排 · 今天已有记录 {value.completedToday} / {value.totalToday} 项</small>{value.preferenceNotice && <p role="status">{value.preferenceNotice}</p>}</div>
      <p className="scope-note">各类单位不同，不合成中考掌握百分比；当前题库也不等于完整年度考试范围。</p>
      <div className="learning-goals-grid">{value.rows.slice(0,4).map(goal=><GoalCard key={goal.id} goal={goal} />)}</div>
      <details className="goals-more"><summary>再看词卡、词汇应用和简答目标</summary><div className="learning-goals-grid">{value.rows.slice(4).map(goal=><GoalCard key={goal.id} goal={goal} />)}</div></details>
      <details className="goals-more"><summary>看看听读、写作与口头练习记录</summary><ul>{value.participation.map(item=><li key={item.id}><strong>{item.label}：{item.count} / {item.total}</strong><p>{item.note}</p></li>)}</ul><small>这些是实际练习或自报记录，不计入上方未看帮助通过。</small></details>
    </>}
  </section>;
}
