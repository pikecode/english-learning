"use client";
import { useEffect, useRef, useState } from "react";
import { dailyPlan, type DailyBudget, type DailyTask } from "../modules/learning/daily-plan";
import { dailyBudgetPreferenceKey, readDailyBudgetPreference } from "../modules/learning/daily-preference";
import { localOwner } from "../modules/storage/identity";
export default function DailyPlan({ active, revision, onNavigate }: { active: boolean; revision: number; onNavigate: (destination: DailyTask["destination"], taskId: string) => void }) {
  const [budget, setBudget] = useState<DailyBudget>(20);
  const [plan, setPlan] = useState<ReturnType<typeof dailyPlan> | null>(null);
  const [failed, setFailed] = useState(false);
  const [preferenceNotice, setPreferenceNotice] = useState("");
  const currentOwner = useRef<string | null>(null);
  const unsaved = useRef<{ owner: string; budget: DailyBudget } | null>(null);
  const refreshRef = useRef<() => void>(() => {});
  useEffect(() => {
    if (!active) return;
    const refresh = () => {
      try {
        const owner = localOwner(); currentOwner.current = owner;
        if (unsaved.current?.owner !== owner) unsaved.current = null;
        let selected: DailyBudget = 20, notice = "";
        if (unsaved.current) { selected = unsaved.current.budget; notice = "时长设置本次有效，浏览器尚未保存；刷新后会恢复原设置。"; }
        else try { selected = readDailyBudgetPreference(localStorage.getItem(dailyBudgetPreferenceKey(owner))); }
        catch { notice = "时长设置暂时无法读取，先按20分钟安排；原设置未修改，可重新选择时长。"; }
        setBudget(selected); setPreferenceNotice(notice);
        setPlan(dailyPlan(localStorage, Date.now(), selected)); setFailed(false);
      } catch { setPlan(null); setFailed(true); }
    };
    refreshRef.current = refresh;
    const onStorage = (event: StorageEvent) => {
      if (event.key && currentOwner.current && event.key === dailyBudgetPreferenceKey(currentOwner.current)) unsaved.current = null;
      refresh();
    };
    refresh();
    const timer = setInterval(refresh, 60000);
    window.addEventListener("storage", onStorage);
    window.addEventListener("english-learning-change", refresh);
    return () => { clearInterval(timer); window.removeEventListener("storage", onStorage); window.removeEventListener("english-learning-change", refresh); };
  }, [active, revision]);
  function changeBudget(selected: DailyBudget) {
    if (![20, 30, 45].includes(selected)) return;
    try {
      const owner = localOwner();
      if (owner !== currentOwner.current) { refreshRef.current(); return; }
      try { localStorage.setItem(dailyBudgetPreferenceKey(owner), JSON.stringify({ version: 1, budget: selected })); unsaved.current = null; }
      catch { unsaved.current = { owner, budget: selected }; }
      refreshRef.current();
    } catch { setPreferenceNotice("学习身份暂时无法读取，时长设置未修改。"); }
  }
  function navigate() {
    try {
      if (localOwner() !== currentOwner.current) { refreshRef.current(); return; }
      const latest = dailyPlan(localStorage, Date.now(), budget);
      const next = latest.tasks.find(item => item.available !== false && !item.done);
      setPlan(latest);
      if (!next) return;
      // Re-read at the click boundary, including changes without a storage event.
      onNavigate(next.destination, next.targetKind ?? next.id);
    } catch { setPlan(null); setFailed(true); }
  }
  if (!active) return null;
  if (failed) return <section className="goal-panel" aria-label="每日安排"><h2>今天的小安排</h2><p role="alert">每日安排暂时无法读取学习记录，请先导出备份核对。原始记录未修改。</p></section>;
  if (!plan) return <section className="goal-panel daily-plan daily-plan-loading" aria-label="每日安排" aria-busy="true"><h2>今天的小安排</h2><p role="status">正在读取本机记录，准备今日安排…</p><div className="daily-plan-placeholder" aria-hidden="true"><span /><span /><span /></div></section>;
  const next = plan.tasks.find(task => task.available !== false && !task.done);
  return <section className="goal-panel daily-plan" aria-label="每日安排">
    <p className="mission-eyebrow">TODAY / 今日主线</p>
    <h2>今天的小安排</h2>
    <div className="daily-plan-budget"><label htmlFor="daily-budget">今天准备学多久？</label>
    <select id="daily-budget" value={budget} onChange={event => changeBudget(Number(event.target.value) as DailyBudget)}><option value={20}>约20分钟</option><option value={30}>约30分钟</option><option value={45}>约45分钟</option></select></div>
    {preferenceNotice && <p role="status">{preferenceNotice}</p>}
    <p role="status">今天已有记录 {plan.completed} / {plan.total} 项 · 安排预计 {plan.estimatedMinutes} 分钟</p>
    <progress aria-label="今日已记录任务" value={plan.completed} max={plan.total} />
    {next ? <div><p><strong>下一步：{next.title}</strong>{next.due ? " · 有到期复习" : ""}</p><p>{next.evidence}</p><button onClick={navigate}>前往这项练习</button></div> : <p>今天这些领域都留下了练习记录，可以休息了。之后还要按安排复习。</p>}
    <details><summary>看看完整安排</summary><ul>{plan.tasks.map(task => <li key={task.id}><strong>{task.available === false ? "暂不安排" : task.done ? "已有记录" : "待练"} · {task.title}</strong><p>{task.available !== false && <>约{task.minutes}分钟{task.due ? " · 有到期复习" : ""} · </>}{task.evidence}</p></li>)}</ul><small>按上海日期统计。时间为粗略预计，时长设置按当前身份保存在本浏览器，不跨设备同步。</small></details>
    <small className="mission-note">每次只专注一小步，累了可以休息。</small>
  </section>;
}
