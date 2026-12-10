"use client";
import { useEffect, useRef, useState } from "react";
import { dailyPlan, type DailyBudget, type DailyTask } from "../modules/learning/daily-plan";
import { dailyBudgetPreferenceKey, readDailyBudgetPreference } from "../modules/learning/daily-preference";
import { lessonMeta as lessons } from "../modules/learning/catalog-meta";
import { defaultLearningRoute, learningRoutes, learningRouteKey, readLearningRoute, type LearningRoute } from "../modules/learning/learning-route";
import { noticeTimeCourse } from "../modules/learning/notice-time-course";
import { localOwner } from "../modules/storage/identity";
export default function DailyPlan({ active, revision, onNavigate, onDiagnostic, onRoadmap, settingsOpen = false, onCloseSettings }: { active: boolean; revision: number; settingsOpen?: boolean; onCloseSettings?: () => void; onDiagnostic?: () => void; onRoadmap?: () => void; onNavigate: (destination: DailyTask["destination"], taskId: string, direct?: boolean) => void }) {
  const [route, setRoute] = useState<LearningRoute>(defaultLearningRoute);
  const [routeNotice, setRouteNotice] = useState("");
  const unsavedRoute = useRef<{ owner: string; route: LearningRoute } | null>(null);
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
        let chosen = { ...defaultLearningRoute }, routeMessage = "";
        if (unsavedRoute.current?.owner !== owner) unsavedRoute.current = null;
        if (unsavedRoute.current) { chosen = unsavedRoute.current.route; routeMessage = "学习重点仅本次有效，尚未保存；刷新后恢复原设置。"; }
        else try { chosen = readLearningRoute(localStorage.getItem(learningRouteKey(owner))); }
        catch { setRoute({ ...defaultLearningRoute }); setRouteNotice("学习重点设置暂时无法读取，原文未修改。请重新选择重点修复后继续。"); setPlan(null); setFailed(true); return; }
        setRoute(chosen); setRouteNotice(routeMessage);
        setPlan(dailyPlan(localStorage, Date.now(), selected, chosen)); setFailed(false);
      } catch { currentOwner.current = null; setRoute({ ...defaultLearningRoute }); setRouteNotice(""); setPlan(null); setFailed(true); }
    };
    refreshRef.current = refresh;
    const onStorage = (event: StorageEvent) => {
      if (event.key && currentOwner.current && event.key === dailyBudgetPreferenceKey(currentOwner.current)) unsaved.current = null;
      if (currentOwner.current && (!event.key || event.key === learningRouteKey(currentOwner.current))) unsavedRoute.current = null;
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
  function changeRoute(chosen: LearningRoute) {
    try {
      const owner = localOwner();
      if (owner !== currentOwner.current) { refreshRef.current(); return; }
      const raw = JSON.stringify(chosen); readLearningRoute(raw);
      try { localStorage.setItem(learningRouteKey(owner), raw); unsavedRoute.current = null; }
      catch { unsavedRoute.current = { owner, route: chosen }; }
      refreshRef.current();
    } catch { setRouteNotice("学习重点未修改，请刷新后重试。"); }
  }
  const routeControls = <details className="route-settings">
    <summary>{route.focus === "notice-time" ? "选择其他学习方向" : `学习重点：${learningRoutes.find(item => item.id === route.focus)?.label}`}<span>{route.focus === "notice-time" ? "选择" : "更改"}</span></summary>
    <p>不必从基础重学，先解决你最需要的一项。</p>
    <fieldset><legend>我想优先练什么？</legend><div className="route-options">{learningRoutes.map(item => <label key={item.id}><input type="radio" name="learning-focus" value={item.id} checked={route.focus === item.id} onChange={() => changeRoute({ version: 1, focus: item.id, lessonId: null })} /><span><strong>{item.label}</strong><small>{item.description}</small></span></label>)}</div></fieldset>
    {route.focus === "grammar" && <label className="route-lesson">具体知识点<select aria-label="选择语法知识点" value={route.lessonId ?? ""} onChange={event => changeRoute({ ...route, lessonId: event.target.value || null })}><option value="">按我的记录推荐</option>{lessons.map(lesson => <option key={lesson.id} value={lesson.id}>{lesson.title}</option>)}</select></label>}
    {route.focus === "notice-time" && <button className="text-button" onClick={() => navigate(true)}>已有基础？直接换段检查</button>}
    {onDiagnostic && <button className="text-button" onClick={onDiagnostic}>不确定薄弱点？做6题语法诊断</button>}
    <small>诊断只提供语法抽样线索。学习重点按当前身份保存在本浏览器，不跨设备同步。</small>
  </details>;
  function navigate(directCheck = false, continuePractice = false) {
    try {
      if (localOwner() !== currentOwner.current) { refreshRef.current(); return; }
      const owner = localOwner();
      const currentRoute = unsavedRoute.current?.owner === owner ? unsavedRoute.current.route : readLearningRoute(localStorage.getItem(learningRouteKey(owner)));
      const latest = dailyPlan(localStorage, Date.now(), budget, currentRoute);
      const next = latest.tasks.find(item => item.available !== false && !item.done) ?? (continuePractice && currentRoute.focus !== "notice-time" ? latest.tasks.find(item => item.available !== false) : undefined);
      setPlan(latest);
      if (!next || (directCheck && (currentRoute.focus !== "notice-time" || next.destination !== "course"))) return;
      // Re-read at the click boundary, including changes without a storage event.
      onNavigate(next.destination, next.destination === "course" && (next.due || directCheck) ? `${next.id}:${next.due ? "review" : "check"}` : next.targetLessonId ?? next.targetKind ?? next.id, currentRoute.focus !== "balanced");
    } catch { setPlan(null); setFailed(true); }
  }
  if (!active) return null;
  if (failed) return <section className="goal-panel daily-plan" aria-label="每日安排"><h1>今天学什么</h1><p role="alert">{routeNotice || "每日安排暂时无法读取学习记录，请先导出备份核对。原始记录未修改。"}</p>{routeControls}</section>;
  if (!plan) return <section className="goal-panel daily-plan daily-plan-loading" aria-label="每日安排" aria-busy="true"><h2>今天的小安排</h2><p role="status">正在读取本机记录，准备今日安排…</p><div className="daily-plan-placeholder" aria-hidden="true"><span /><span /><span /></div></section>;
  const next = plan.tasks.find(task => task.available !== false && !task.done);
  if (route.focus === "notice-time") return <section className="goal-panel daily-plan course-home" aria-label="每日安排">
    <p className="today-label">今天学</p><h1>{next ? next.due ? "再听一次，还能听准吗？" : next.resumeCourse ? "换一段，你能自己找到吗？" : "活动改到几点了？" : "这一轮，已经练过了"}</h1>
    <p className="course-plan-meta">听力 · 约8分钟{next?.due ? " · 到期复测" : next?.resumeCourse ? " · 接着上次学" : ""}</p>
    {next && <p className="today-purpose">{next.due||next.resumeCourse?"只找一个信息：最终时间。":"小林还以为是四点，帮他确认一下。"}</p>}
    {next && !next.due && !next.resumeCourse && <div className="notice-slip" aria-label="待确认的社团通知"><span>原定</span><strong>4:00</strong><span aria-hidden="true">→</span><span className="notice-unknown">几点？</span></div>}
    {routeNotice && <p role="status">{routeNotice}</p>}
    {next ? <><button className="course-primary" onClick={() => navigate()}>{next.due ? "开始到期复测" : next.resumeCourse ? "继续学习" : "听通知，找时间"}</button></> : <div className="daily-plan-finished">
      {onRoadmap && <button className="course-primary" onClick={onRoadmap}>安排接下来的学习</button>}
      <div className="today-quick-continue" aria-label="顺手再练一组">
        <small>意犹未尽？顺手再练 3 分钟：</small>
        <div>
          <button type="button" className="secondary" onClick={() => onNavigate("words", "words", true)}>补 5 个词卡</button>
          <button type="button" className="secondary" onClick={() => onNavigate("passages", "passages", true)}>听读一篇短文</button>
        </div>
      </div>
    </div>}
    <details className="course-home-settings" hidden={!settingsOpen} open={settingsOpen}><summary>学习设置</summary><button className="text-button" onClick={onCloseSettings}>返回学习</button>{routeControls}
    {plan.tasks[0].nextReviewAt !== undefined && <p className="course-review-time">{plan.tasks[0].due ? "本次复测已到期" : "下次检查"}：<time dateTime={new Date(plan.tasks[0].nextReviewAt).toISOString()}>{new Date(plan.tasks[0].nextReviewAt).toLocaleString("zh-CN",{timeZone:"Asia/Shanghai",month:"long",day:"numeric",hour:"2-digit",minute:"2-digit",hour12:false})}</time>（上海时间）</p>}
    <details className="course-outline"><summary>查看学习安排</summary><ol className="course-route"><li><span>1</span><div><strong>看懂怎么判断</strong><small>3个关键表达 + 一个示范</small></div></li><li><span>2</span><div><strong>跟着练一次</strong><small>有帮助也可以完成</small></div></li><li><span>3</span><div><strong>换段通知，自己听</strong><small>检查能否用上刚才的方法</small></div></li></ol></details>
    </details>
  </section>;
  const taskCategory = (task: DailyTask) => ({ words: "词卡", passages: "短文", grammar: "语法", sentences: "整句", skills: "综合", course: "听力" }[task.destination] ?? "练习");
  const taskPurpose = (task: DailyTask) => {
    if (task.destination === "words") return task.due ? "先复习到期词，再认读本轮新词。" : "每轮最多5个词，先听音看例句。";
    if (task.destination === "passages") return "听读一句、跟读练熟，再试着遮词回忆。";
    if (task.destination === "grammar") return "先看懂核心规则，再做几道小练习。";
    if (task.destination === "sentences") return "把原句按要求改写，保存自己的表达。";
    return task.evidence;
  };
  const activeTasks = plan.tasks.filter(task => task.available !== false);
  return <section className="goal-panel daily-plan focused-home" aria-label="每日安排">
    <p className="today-label">今天学</p><h1>{next ? ({words:"认读与复习单词",passages:"读一篇短文"}[next.id] ?? next.title) : "今日完成"}</h1>
    <p className="course-plan-meta task-meta">{next ? `${taskCategory(next)} · 约${next.minutes}分钟${next.due ? " · 到期复习" : ""}${plan.total > 1 ? ` · 第 ${Math.min(plan.completed + 1, plan.total)} / ${plan.total} 步` : ""}` : `今天的 ${plan.total} 项安排都已有记录`}</p>
    {next && <p className="today-purpose">{taskPurpose(next)}</p>}
    {activeTasks.length > 1 && <div className="today-step-dots" aria-hidden="true">{activeTasks.map(task => <span key={task.id} className={task.done ? "is-done" : task.id === next?.id ? "is-current" : ""} />)}</div>}
    {routeNotice && <p role="status">{routeNotice}</p>}
    {preferenceNotice && <p role="status">{preferenceNotice}</p>}
    {next ? <div className="visual-task-action"><button className="course-primary" onClick={() => navigate()}>{next.due ? "开始复习" : "开始学习"}</button></div> : <div className="daily-plan-finished"><button className="course-primary" onClick={() => navigate(false, true)}>再学一组</button>{onRoadmap && <button className="text-button" onClick={onRoadmap}>安排接下来的学习</button>}</div>}
    <details className="daily-adjust" hidden={!settingsOpen} open={settingsOpen}><summary>学习设置</summary><button className="text-button" onClick={onCloseSettings}>返回学习</button>
    {routeControls}
    <div className="daily-plan-budget"><label htmlFor="daily-budget">今天可用时间</label><select id="daily-budget" value={budget} onChange={event => changeBudget(Number(event.target.value) as DailyBudget)}><option value={20}>约20分钟</option><option value={30}>约30分钟</option><option value={45}>约45分钟</option></select></div>
    <p role="status">今天已有记录 {plan.completed} / {plan.total} 项 · 安排预计 {plan.estimatedMinutes} 分钟</p>
    <details className="daily-task-list"><summary>看看完整安排</summary><ul>{plan.tasks.map(task => <li key={task.id}><strong>{task.available === false ? "暂不安排" : task.done ? "已有记录" : "待练"} · {task.title}</strong><p>{task.available !== false && <>约{task.minutes}分钟{task.due ? " · 有到期复习" : ""} · </>}{task.evidence}</p></li>)}</ul><small>按上海日期统计。时间为粗略预计，时长设置按当前身份保存在本浏览器，不跨设备同步。</small></details>
    <details className="route-outcomes"><summary>多久能看到进步？</summary>
      <ol><li><strong>今天：完成一个小目标</strong><p>{route.focus === "vocabulary" ? "认读少量词，再用场景句理解。" : route.focus === "grammar" ? "围绕选中的知识点练习，再用阅读理解句意。" : route.focus === "listening" ? "完整听取一段信息，再核对听清了什么。" : route.focus === "reading" ? "读懂一小段，能回到原文指出依据。" : route.focus === "writing" ? "先变换一句，再写一小段，保存自己的表达。" : "完成今日词、句和应用任务，找到仍需帮助的部分。"}保存记录表示练过，不等于掌握。</p></li><li><strong>下一步：不看帮助再试</strong><p>先理解，再尝试独立完成；答错就回看解释，不必从头重学。</p></li><li><strong>复习到期：检查是否还会</strong><p>原有复习节奏继续生效。词汇采用一、三、七天复习；其他领域按各自记录安排。</p></li></ol>
      <p><strong>先用7天观察适合自己的节奏：</strong>回看哪些任务已能独立完成、哪些仍需帮助，不以连续打卡或完成数量判断掌握。20分钟适合作为每天可用时间的起点；专门补弱时任务可能更短，完成即可休息。先试学几天，再依据独立完成和到期复测调整范围。不能仅凭每天时长估计提分或全库完成日期。</p>
    </details>
    </details>
  </section>;
}
