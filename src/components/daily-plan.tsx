"use client";
import { useEffect, useRef, useState } from "react";
import { dailyPlan, type DailyBudget, type DailyTask } from "../modules/learning/daily-plan";
import { dailyBudgetPreferenceKey, readDailyBudgetPreference } from "../modules/learning/daily-preference";
import { lessonMeta as lessons } from "../modules/learning/catalog-meta";
import { defaultLearningRoute, learningRoutes, learningRouteKey, readLearningRoute, type LearningRoute } from "../modules/learning/learning-route";
import {
  computeStudyRhythm,
  type StudyDestination,
  type StudyRhythmSummary,
} from "../modules/learning/study-rhythm";
import { localOwner } from "../modules/storage/identity";
import StudyIcon, { type StudyIconName } from "./study-icons";

const questIcons: Record<string, StudyIconName> = {
  "quest-words": "words",
  "quest-core": "word-form",
  "quest-sense": "course",
};

export default function DailyPlan({
  active,
  revision,
  onNavigate,
  onStartDestination,
  onDiagnostic,
  onRoadmap,
  settingsOpen = false,
  onCloseSettings,
}: {
  active: boolean;
  revision: number;
  settingsOpen?: boolean;
  onCloseSettings?: () => void;
  onDiagnostic?: () => void;
  onRoadmap?: () => void;
  onStartDestination?: (destination: StudyDestination) => void;
  onNavigate: (destination: DailyTask["destination"], taskId: string, direct?: boolean) => void;
}) {
  const [route, setRoute] = useState<LearningRoute>(defaultLearningRoute);
  const [routeNotice, setRouteNotice] = useState("");
  const unsavedRoute = useRef<{ owner: string; route: LearningRoute } | null>(null);
  const [budget, setBudget] = useState<DailyBudget>(20);
  const [plan, setPlan] = useState<ReturnType<typeof dailyPlan> | null>(null);
  const [rhythm, setRhythm] = useState<StudyRhythmSummary | null>(null);
  const [failed, setFailed] = useState(false);
  const [preferenceNotice, setPreferenceNotice] = useState("");
  const currentOwner = useRef<string | null>(null);
  const unsaved = useRef<{ owner: string; budget: DailyBudget } | null>(null);
  const refreshRef = useRef<() => void>(() => {});

  useEffect(() => {
    if (!active) return;
    const refresh = () => {
      try {
        const owner = localOwner();
        currentOwner.current = owner;
        if (unsaved.current?.owner !== owner) unsaved.current = null;
        let selected: DailyBudget = 20, notice = "";
        if (unsaved.current) {
          selected = unsaved.current.budget;
          notice = "时长设置本次有效，浏览器尚未保存；刷新后会恢复原设置。";
        } else {
          try {
            selected = readDailyBudgetPreference(localStorage.getItem(dailyBudgetPreferenceKey(owner)));
          } catch {
            notice = "时长设置暂时无法读取，先按20分钟安排；原设置未修改，可重新选择时长。";
          }
        }
        setBudget(selected);
        setPreferenceNotice(notice);
        let chosen = { ...defaultLearningRoute }, routeMessage = "";
        if (unsavedRoute.current?.owner !== owner) unsavedRoute.current = null;
        if (unsavedRoute.current) {
          chosen = unsavedRoute.current.route;
          routeMessage = "学习重点仅本次有效，尚未保存；刷新后恢复原设置。";
        } else {
          try {
            chosen = readLearningRoute(localStorage.getItem(learningRouteKey(owner)));
          } catch {
            setRoute({ ...defaultLearningRoute });
            setRouteNotice("学习重点设置暂时无法读取，原文未修改。请重新选择重点修复后继续。");
            setPlan(null);
            setRhythm(null);
            setFailed(true);
            return;
          }
        }
        setRoute(chosen);
        setRouteNotice(routeMessage);
        const now = Date.now();
        setPlan(dailyPlan(localStorage, now, selected, chosen));
        try {
          setRhythm(computeStudyRhythm(localStorage, now));
        } catch {
          setRhythm(null);
        }
        setFailed(false);
      } catch {
        currentOwner.current = null;
        setRoute({ ...defaultLearningRoute });
        setRouteNotice("");
        setPlan(null);
        setRhythm(null);
        setFailed(true);
      }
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
    return () => {
      clearInterval(timer);
      window.removeEventListener("storage", onStorage);
      window.removeEventListener("english-learning-change", refresh);
    };
  }, [active, revision]);

  function changeBudget(selected: DailyBudget) {
    if (![20, 30, 45].includes(selected)) return;
    try {
      const owner = localOwner();
      if (owner !== currentOwner.current) { refreshRef.current(); return; }
      try {
        localStorage.setItem(dailyBudgetPreferenceKey(owner), JSON.stringify({ version: 1, budget: selected }));
        unsaved.current = null;
      } catch {
        unsaved.current = { owner, budget: selected };
      }
      refreshRef.current();
    } catch {
      setPreferenceNotice("学习身份暂时无法读取，时长设置未修改。");
    }
  }

  function changeRoute(chosen: LearningRoute) {
    try {
      const owner = localOwner();
      if (owner !== currentOwner.current) { refreshRef.current(); return; }
      const raw = JSON.stringify(chosen);
      readLearningRoute(raw);
      try {
        localStorage.setItem(learningRouteKey(owner), raw);
        unsavedRoute.current = null;
      } catch {
        unsavedRoute.current = { owner, route: chosen };
      }
      refreshRef.current();
    } catch {
      setRouteNotice("学习重点未修改，请刷新后重试。");
    }
  }

  const routeControls = (
    <details className="route-settings">
      <summary>
        {route.focus === "notice-time"
          ? "切换专项学习方向"
          : `学习重点：${learningRoutes.find((item) => item.id === route.focus)?.label}`}
        <span>{route.focus === "notice-time" ? "选择" : "更改"}</span>
      </summary>
      <p>不必从基础重学，先解决你最需要的一项。</p>
      <fieldset>
        <legend>我想优先练什么？</legend>
        <div className="route-options">
          {learningRoutes.map((item) => (
            <label key={item.id}>
              <input
                type="radio"
                name="learning-focus"
                value={item.id}
                checked={route.focus === item.id}
                onChange={() => changeRoute({ version: 1, focus: item.id, lessonId: null })}
              />
              <span>
                <strong>{item.label}</strong>
                <small>{item.description}</small>
              </span>
            </label>
          ))}
        </div>
      </fieldset>
      {route.focus === "grammar" && (
        <label className="route-lesson">
          具体知识点
          <select
            aria-label="选择语法知识点"
            value={route.lessonId ?? ""}
            onChange={(event) => changeRoute({ ...route, lessonId: event.target.value || null })}
          >
            <option value="">按我的记录推荐</option>
            {lessons.map((lesson) => (
              <option key={lesson.id} value={lesson.id}>
                {lesson.title}
              </option>
            ))}
          </select>
        </label>
      )}
      {route.focus === "notice-time" && (
        <button className="text-button" onClick={() => navigate(true)}>
          已有基础？直接换段检查
        </button>
      )}
      {onDiagnostic && (
        <button className="text-button" onClick={onDiagnostic}>
          不确定薄弱点？做6题语法诊断
        </button>
      )}
      <small>诊断只提供语法抽样线索。学习重点按当前身份保存在本浏览器，不跨设备同步。</small>
    </details>
  );

  function navigate(directCheck = false, continuePractice = false) {
    try {
      if (localOwner() !== currentOwner.current) { refreshRef.current(); return; }
      const owner = localOwner();
      const currentRoute =
        unsavedRoute.current?.owner === owner
          ? unsavedRoute.current.route
          : readLearningRoute(localStorage.getItem(learningRouteKey(owner)));
      const latest = dailyPlan(localStorage, Date.now(), budget, currentRoute);
      const next =
        latest.tasks.find((item) => item.available !== false && !item.done) ??
        (continuePractice && currentRoute.focus !== "notice-time"
          ? latest.tasks.find((item) => item.available !== false)
          : undefined);
      setPlan(latest);
      if (!next || (directCheck && (currentRoute.focus !== "notice-time" || next.destination !== "course"))) return;
      onNavigate(
        next.destination,
        next.destination === "course" && (next.due || directCheck)
          ? `${next.id}:${next.due ? "review" : "check"}`
          : next.targetLessonId ?? next.targetKind ?? next.id,
        currentRoute.focus !== "balanced",
      );
    } catch {
      setPlan(null);
      setFailed(true);
    }
  }

  function launchQuest(destination: StudyDestination) {
    if (destination === "course") {
      navigate();
      return;
    }
    if (onStartDestination) {
      onStartDestination(destination);
      return;
    }
    onNavigate(
      destination === "word-form" ||
        destination === "mini-mock" ||
        destination === "word-forge" ||
        destination === "notice-inspector"
        ? "skills"
        : destination,
      destination,
      true,
    );
  }

  if (!active) return null;
  if (failed) {
    return (
      <section className="goal-panel daily-plan" aria-label="每日安排">
        <h1>今天学什么</h1>
        <p role="alert">
          {routeNotice || "每日安排暂时无法读取学习记录，请先导出备份核对。原始记录未修改。"}
        </p>
        {routeControls}
      </section>
    );
  }
  if (!plan) {
    return (
      <section className="goal-panel daily-plan daily-plan-loading" aria-label="每日安排" aria-busy="true">
        <h2>正在准备今日闯关主线</h2>
        <p role="status">正在读取本机记录…</p>
        <div className="daily-plan-placeholder" aria-hidden="true">
          <span /><span /><span />
        </div>
      </section>
    );
  }

  const next = plan.tasks.find((task) => task.available !== false && !task.done);

  // Unified Grade-9 Rescue Quest Hero (default route)
  if (route.focus === "notice-time" && rhythm) {
    const activeStage = rhythm.stageLadder[rhythm.activeStageIndex];
    const firstPendingQuest = rhythm.dailyQuests.find((q) => !q.done) ?? null;
    const allClearedToday = rhythm.dailyQuestsCompleted === rhythm.dailyQuestsTotal;
    const noticeDue = Boolean(next?.due);

    return (
      <section className="quest-hero" aria-label="每日安排">
        <div className="quest-hero-head">
          <div className="quest-stage-title-row">
            <h1>
              第 {rhythm.activeStageIndex + 1} 关 · {activeStage.label}
            </h1>
            <span className="quest-progress-pill">
              今日 {rhythm.dailyQuestsCompleted}/{rhythm.dailyQuestsTotal} 步
            </span>
          </div>
          <p className="quest-stage-summary">{activeStage.goalSummary}</p>
        </div>

        <div className="quest-stage-track" aria-label="初三保底三档关卡">
          {rhythm.stageLadder.map((stage, idx) => (
            <button
              key={stage.id}
              type="button"
              className={`stage-step-btn${idx === rhythm.activeStageIndex ? " is-current" : ""}${stage.cleared ? " is-cleared" : ""}`}
              onClick={() => launchQuest("mini-mock")}
            >
              <span className="stage-step-label">{stage.label}</span>
              <span className="stage-step-stars" aria-label={`${stage.stars} 颗星`}>
                {[0, 1, 2].map((s) => (
                  <span key={s} className={s < stage.stars ? "is-lit" : ""}>
                    <StudyIcon name="star" size={13} filled={s < stage.stars} />
                  </span>
                ))}
              </span>
            </button>
          ))}
        </div>

        {allClearedToday && (
          <div className="quest-celebration" role="status">
            <span className="quest-celebration-icon">
              <StudyIcon name="trophy" size={22} />
            </span>
            <div>
              <strong>今日 3 步闯关全部通关！</strong>
              <p>本周已打卡 {rhythm.weekActiveCount}/{rhythm.weekTarget} 天，随时可以挑战 15 分钟小模考冲三星。</p>
            </div>
          </div>
        )}

        <ol className="hero-quest-list" aria-label="今日三步闯关任务">
          {rhythm.dailyQuests.map((quest) => {
            const isNoticeQuest = quest.id === "quest-sense" && !rhythm.noticeCourseDoneToday;
            const isCurrent = !quest.done && firstPendingQuest?.id === quest.id;
            const actionText = quest.done
              ? "已完成"
              : noticeDue && isNoticeQuest
                ? "开始到期复测"
                : isNoticeQuest
                  ? "听通知，找时间"
                  : "开始";
            return (
              <li
                key={quest.id}
                className={`hero-quest-row${quest.done ? " is-done" : ""}${isCurrent ? " is-current" : ""}`}
              >
                <span className="hero-quest-num" aria-hidden="true">
                  {quest.done ? <StudyIcon name="check" size={15} /> : quest.step}
                </span>
                <span className="hero-quest-icon" aria-hidden="true">
                  <StudyIcon name={questIcons[quest.id] ?? "words"} size={18} />
                </span>
                <div className="hero-quest-copy">
                  <strong>{quest.title}</strong>
                  <small>{quest.detail}</small>
                </div>
                <button
                  type="button"
                  className={isCurrent ? "hero-quest-go is-primary" : "hero-quest-go"}
                  onClick={() =>
                    isNoticeQuest ? navigate() : launchQuest(quest.destination)
                  }
                >
                  {actionText}
                </button>
              </li>
            );
          })}
        </ol>

        <div className="quest-hero-cta">
          {noticeDue ? (
            <button type="button" className="course-primary" onClick={() => navigate()}>
              开始到期复测 · 听通知找时间
            </button>
          ) : firstPendingQuest ? (
            <button
              type="button"
              className="course-primary"
              onClick={() =>
                firstPendingQuest.id === "quest-sense" && !rhythm.noticeCourseDoneToday
                  ? navigate()
                  : launchQuest(firstPendingQuest.destination)
              }
            >
              继续第 {firstPendingQuest.step} 步 · {firstPendingQuest.title}
            </button>
          ) : (
            <button
              type="button"
              className="course-primary"
              onClick={() => launchQuest("mini-mock")}
            >
              挑战 15 分钟阶段小模考
            </button>
          )}
        </div>

        <div className="hero-week-strip" aria-label="本周学习打卡">
          <ol className="checkin-week" aria-label="本周七天打卡记录">
            {rhythm.weekDays.map((day) => (
              <li
                key={day.date}
                className={`${day.active ? "is-active" : ""}${day.isToday ? " is-today" : ""}${day.future ? " is-future" : ""}`}
                aria-label={`周${day.label}${day.isToday ? "（今天）" : ""}：${day.active ? "已打卡" : day.future ? "未到" : "未打卡"}`}
              >
                <span className="checkin-dot" aria-hidden="true">
                  {day.active ? <StudyIcon name="check" size={14} /> : day.isToday ? "今" : ""}
                </span>
                <small>{day.label}</small>
              </li>
            ))}
          </ol>
          <p className="hero-week-meta">
            本周已学 <strong>{rhythm.weekActiveCount}/{rhythm.weekTarget}</strong> 天 · 累计{" "}
            <strong>{rhythm.totalActiveDays}</strong> 天
            {rhythm.nextCard ? ` · 距【${rhythm.nextCard.title}】差：${rhythm.nextCard.hint}` : ""}
          </p>
        </div>

        {routeNotice && <p role="status">{routeNotice}</p>}

        <details className="course-home-settings" hidden={!settingsOpen} open={settingsOpen}>
          <summary>学习设置</summary>
          <button className="text-button" onClick={onCloseSettings}>
            返回学习
          </button>
          {routeControls}
          {plan.tasks[0].nextReviewAt !== undefined && (
            <p className="course-review-time">
              {plan.tasks[0].due ? "本次复测已到期" : "下次听力检查"}：
              <time dateTime={new Date(plan.tasks[0].nextReviewAt).toISOString()}>
                {new Date(plan.tasks[0].nextReviewAt).toLocaleString("zh-CN", {
                  timeZone: "Asia/Shanghai",
                  month: "long",
                  day: "numeric",
                  hour: "2-digit",
                  minute: "2-digit",
                  hour12: false,
                })}
              </time>
              （上海时间）
            </p>
          )}
        </details>
      </section>
    );
  }

  // Focused custom route view (e.g., user explicitly selected grammar / vocabulary / balanced)
  const taskCategory = (task: DailyTask) =>
    ({ words: "词卡", passages: "短文", grammar: "语法", sentences: "整句", skills: "综合", course: "听力" }[task.destination] ?? "练习");
  const taskPurpose = (task: DailyTask) => {
    if (task.destination === "words") return task.due ? "先复习到期词，再认读本轮新词。" : "每轮最多5个词，先听音看例句。";
    if (task.destination === "passages") return "听读一句、跟读练熟，再试着遮词回忆。";
    if (task.destination === "grammar") return "先看懂核心规则，再做几道小练习。";
    if (task.destination === "sentences") return "把原句按要求改写，保存自己的表达。";
    return task.evidence;
  };
  const activeTasks = plan.tasks.filter((task) => task.available !== false);

  return (
    <section className="goal-panel daily-plan focused-home" aria-label="每日安排">
      <h1>{next ? ({ words: "认读与复习单词", passages: "读一篇短文" }[next.id] ?? next.title) : "今日完成"}</h1>
      <p className="course-plan-meta task-meta">
        {next
          ? `${taskCategory(next)} · 约${next.minutes}分钟${next.due ? " · 到期复习" : ""}${plan.total > 1 ? ` · 第 ${Math.min(plan.completed + 1, plan.total)} / ${plan.total} 步` : ""}`
          : `今天的 ${plan.total} 项安排都已有记录`}
      </p>
      {next && <p className="today-purpose">{taskPurpose(next)}</p>}
      {activeTasks.length > 1 && (
        <div className="today-step-dots" aria-hidden="true">
          {activeTasks.map((task) => (
            <span key={task.id} className={task.done ? "is-done" : task.id === next?.id ? "is-current" : ""} />
          ))}
        </div>
      )}
      {routeNotice && <p role="status">{routeNotice}</p>}
      {preferenceNotice && <p role="status">{preferenceNotice}</p>}
      {next ? (
        <div className="visual-task-action">
          <button className="course-primary" onClick={() => navigate()}>
            {next.due ? "开始复习" : "开始学习"}
          </button>
        </div>
      ) : (
        <div className="daily-plan-finished">
          <button className="course-primary" onClick={() => navigate(false, true)}>
            再学一组
          </button>
          {onRoadmap && (
            <button className="text-button" onClick={onRoadmap}>
              安排接下来的学习
            </button>
          )}
        </div>
      )}
      <details className="daily-adjust" hidden={!settingsOpen} open={settingsOpen}>
        <summary>学习设置</summary>
        <button className="text-button" onClick={onCloseSettings}>
          返回学习
        </button>
        {routeControls}
        <div className="daily-plan-budget">
          <label htmlFor="daily-budget">今天可用时间</label>
          <select id="daily-budget" value={budget} onChange={(event) => changeBudget(Number(event.target.value) as DailyBudget)}>
            <option value={20}>约20分钟</option>
            <option value={30}>约30分钟</option>
            <option value={45}>约45分钟</option>
          </select>
        </div>
        <p role="status">
          今天已有记录 {plan.completed} / {plan.total} 项 · 安排预计 {plan.estimatedMinutes} 分钟
        </p>
        <details className="daily-task-list">
          <summary>看看完整安排</summary>
          <ul>
            {plan.tasks.map((task) => (
              <li key={task.id}>
                <strong>
                  {task.available === false ? "暂不安排" : task.done ? "已有记录" : "待练"} · {task.title}
                </strong>
                <p>
                  {task.available !== false && <>约{task.minutes}分钟{task.due ? " · 有到期复习" : ""} · </>}
                  {task.evidence}
                </p>
              </li>
            ))}
          </ul>
          <small>按上海日期统计。时间为粗略预计，时长设置按当前身份保存在本浏览器，不跨设备同步。</small>
        </details>
      </details>
    </section>
  );
}
