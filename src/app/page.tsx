"use client";
import { useCallback, useEffect, useState } from "react";
import dynamic from "next/dynamic";
import { localOwner } from "../modules/storage/identity";
import LearningSync from "../components/learning-sync";
import LearningEntrance from "../components/learning-entrance";
import StudentNavigation from "../components/student-navigation";
import GrowthProgress from "../components/growth-progress";
import CelebrationToast from "../components/celebration-toast";
import {
  isSoundFxEnabled,
  playCorrectChime,
  setSoundFxEnabled,
  soundFxEvent,
} from "../modules/client/sound-fx";
import DailyPlan from "../components/daily-plan";
import StudyCheckinStrip from "../components/study-checkin-strip";
import type { StudyDestination } from "../modules/learning/study-rhythm";
import { learningRouteKey, type LearningFocus } from "../modules/learning/learning-route";
import type { SkillKind } from "../modules/learning/skills";
import type { GrammarLaunch, GrammarLaunchInput } from "../components/grammar-workspace";

const LearningGoals = dynamic(() => import("../components/learning-goals"), {
  loading: () => <p role="status">正在读取学习进度…</p>,
});
const OverallLearningRoute = dynamic(
  () => import("../components/overall-learning-route"),
  { loading: () => <p role="status">正在准备学习路线…</p> },
);
const NoticeTimeCourse = dynamic(
  () => import("../components/notice-time-course"),
  { loading: () => <p role="status">正在准备能力课…</p> },
);
const CampusCollection = dynamic(
  () => import("../components/campus-collection"),
  { loading: () => <p role="status">正在读取我的收藏…</p> },
);
const PassageLearning = dynamic(
  () => import("../components/passage-learning"),
  { loading: () => <p role="status">正在准备短文课程…</p> },
);
const WordBankLearning = dynamic(
  () => import("../components/word-bank-learning"),
  { loading: () => <p role="status">正在准备词卡…</p> },
);
const SkillsTraining = dynamic(
  () => import("../components/skills-training"),
  { loading: () => <p role="status">正在准备专项训练…</p> },
);
const SentenceExpressionTraining = dynamic(
  () => import("../components/sentence-expression-training"),
  { loading: () => <p role="status">正在准备整句训练…</p> },
);
const GrammarWorkspace = dynamic(
  () => import("../components/grammar-workspace"),
  { loading: () => <p role="status">正在准备专项练习…</p> },
);
const ProgressDetailsDrawer = dynamic(
  () => import("../components/progress-details-drawer"),
  { loading: () => <p role="status">正在读取专项详情…</p> },
);
const WeakReviewHub = dynamic(
  () => import("../components/weak-review-hub"),
  { loading: () => null },
);
const WordForgeGame = dynamic(
  () => import("../components/word-forge-game"),
  { loading: () => <p role="status">正在打开词形拼装工坊…</p> },
);
const NoticeInspectorGame = dynamic(
  () => import("../components/notice-inspector-game"),
  { loading: () => <p role="status">正在打开校园情报核对官…</p> },
);
const AchievementAlbum = dynamic(
  () => import("../components/achievement-album"),
  { loading: () => <p role="status">正在打开成就图鉴…</p> },
);
const MiniMockExam = dynamic(
  () => import("../components/mini-mock-exam"),
  { loading: () => <p role="status">正在准备阶段闯关小模考…</p> },
);
const WeeklyParentReport = dynamic(
  () => import("../components/weekly-parent-report"),
  { loading: () => null },
);

export default function Home() {
  const [view, setView] = useState<
    "learn" | "progress" | "collection" | "skills" | "roadmap"
  >("learn");
  const [dailySentence, setDailySentence] = useState(false);
  const [abilityCourse, setAbilityCourse] = useState<{
    direct: boolean;
    review: boolean;
  } | null>(null);
  const [skillEntry, setSkillEntry] = useState<{
    kind: SkillKind;
    id: number;
  } | null>(null);
  const [passageEntry, setPassageEntry] = useState(0);
  const [wordEntry, setWordEntry] = useState(0);
  const [explore, setExplore] = useState(false);
  const [toolsOpen, setToolsOpen] = useState(false);
  const [planSettingsOpen, setPlanSettingsOpen] = useState(false);
  const [serverBackupReady, setServerBackupReady] = useState(false);
  const [accountId, setAccountId] = useState<string | null>(null);
  const [dataVersion, setDataVersion] = useState(0);
  const [backupReviewRequest, setBackupReviewRequest] = useState(0);
  const [inTraining, setInTraining] = useState(false);
  const [inWordBank, setInWordBank] = useState(false);
  const [inCourse, setInCourse] = useState(false);
  const [grammarLaunch, setGrammarLaunch] = useState<GrammarLaunch | null>(null);
  const [grammarFocused, setGrammarFocused] = useState(false);
  const [miniMockOpen, setMiniMockOpen] = useState(false);
  const [wordForgeOpen, setWordForgeOpen] = useState(false);
  const [inspectorOpen, setInspectorOpen] = useState(false);
  const [soundOn, setSoundOn] = useState(true);
  const [notice, setNotice] = useState("");

  useEffect(() => {
    const sync = () => setSoundOn(isSoundFxEnabled());
    sync();
    window.addEventListener(soundFxEvent, sync);
    window.addEventListener("storage", sync);
    return () => {
      window.removeEventListener(soundFxEvent, sync);
      window.removeEventListener("storage", sync);
    };
  }, []);

  const bumpDataVersion = useCallback(() => {
    setDataVersion((value) => value + 1);
  }, []);

  const courseActiveChange = useCallback((active: boolean) => {
    setInCourse(active);
    if (!active) setPassageEntry(0);
  }, []);

  const wordBankActiveChange = useCallback((active: boolean) => {
    setInWordBank(active);
    if (!active) setWordEntry(0);
  }, []);

  const startGrammar = useCallback((launch: GrammarLaunchInput) => {
    setGrammarLaunch({ ...launch, id: Date.now() });
    setGrammarFocused(true);
    window.scrollTo({ top: 0 });
  }, []);

  const closeGrammar = useCallback((daily: boolean) => {
    setGrammarLaunch(null);
    setGrammarFocused(false);
    setDataVersion((value) => value + 1);
    if (daily) {
      setView("learn");
      window.scrollTo({ top: 0 });
    }
  }, []);

  const launchStudyDestination = useCallback(
    (destination: StudyDestination) => {
      setToolsOpen(false);
      setPlanSettingsOpen(false);
      if (destination === "course") {
        setView("learn");
        setAbilityCourse({ direct: false, review: false });
      } else if (destination === "words") {
        setView("learn");
        setExplore(true);
        setWordEntry((value) => value + 1);
      } else if (destination === "passages") {
        setView("learn");
        setExplore(true);
        setPassageEntry((value) => value + 1);
      } else if (destination === "grammar") {
        startGrammar({ kind: "recommended", daily: true });
      } else if (destination === "word-form") {
        setDailySentence(false);
        setSkillEntry({ kind: "word-form", id: Date.now() });
        setView("skills");
      } else if (destination === "mini-mock") {
        setMiniMockOpen(true);
      } else if (destination === "word-forge") {
        setWordForgeOpen(true);
      } else if (destination === "notice-inspector") {
        setInspectorOpen(true);
      } else if (destination === "sentences") {
        setDailySentence(true);
        setInTraining(true);
        setView("skills");
      } else if (destination === "skills") {
        setDailySentence(false);
        setSkillEntry(null);
        setView("skills");
      }
      window.scrollTo({ top: 0 });
    },
    [startGrammar],
  );

  function openPlannedPractice(focus: LearningFocus) {
    try {
      localStorage.setItem(
        learningRouteKey(localOwner()),
        JSON.stringify({ version: 1, focus, lessonId: null }),
      );
      setView("learn");
      setToolsOpen(false);
      setDataVersion((value) => value + 1);
      requestAnimationFrame(() =>
        document.querySelector(".daily-plan")?.scrollIntoView({ block: "start" }),
      );
    } catch {
      setNotice("学习方向暂时无法保存，原进度未修改，请稍后重试。");
    }
  }

  const busy =
    inWordBank ||
    inCourse ||
    inTraining ||
    grammarLaunch !== null ||
    miniMockOpen ||
    wordForgeOpen ||
    inspectorOpen;
  const focused =
    inWordBank ||
    inCourse ||
    inTraining ||
    grammarFocused ||
    miniMockOpen ||
    wordForgeOpen ||
    inspectorOpen;
  const showExplore = view === "learn" && (inCourse || inWordBank || explore || wordEntry > 0 || passageEntry > 0);
  const showPassages = showExplore && !inWordBank;
  const showWordBank = showExplore && !inCourse;

  return (
    <div className={`shell student-app${focused ? " focus-session" : ""}`}>
      <LearningEntrance
        footer={
          view === "progress" ? (
            <footer>
              <details>
                <summary>学习与记录说明</summary>
                <p>
                  原创样例课程仍待教学审核。进度保存在本机，关联账号后自动同步；成长点记录努力，不代表掌握程度。
                </p>
              </details>
            </footer>
          ) : null
        }
        accountVisible={view === "progress" && !busy}
        busy={busy}
        onServerReady={setServerBackupReady}
        onIdentityChange={setAccountId}
        onOpenAccount={() => {
          setView("progress");
          setToolsOpen(false);
          requestAnimationFrame(() =>
            document
              .getElementById("learning-account")
              ?.scrollIntoView({ block: "start" }),
          );
        }}
      >
        <LearningSync
          userId={accountId}
          busy={busy}
          onApplied={bumpDataVersion}
          onReview={() => {
            if (busy) return;
            setView("progress");
            setToolsOpen(false);
            setBackupReviewRequest((value) => value + 1);
          }}
        />
        <main>
          <CelebrationToast
            onOpenCollection={() => {
              setView("collection");
              setMiniMockOpen(false);
              setWordForgeOpen(false);
              setInspectorOpen(false);
              setToolsOpen(false);
              window.scrollTo({ top: 0 });
            }}
          />
          {view === "learn" && !busy && (
            <div className="home-growth">
              <GrowthProgress
                key={`home-growth-${dataVersion}`}
                chip
                onOpenRank={() => {
                  setView("collection");
                  setToolsOpen(false);
                  window.scrollTo({ top: 0 });
                }}
              />
            </div>
          )}
          {!busy && (
            <StudentNavigation
              active={
                view === "collection"
                  ? "collection"
                  : view === "progress" || view === "roadmap"
                    ? "progress"
                    : "learn"
              }
              onSelect={(tab) => {
                setView(tab);
                setExplore(false);
                setPlanSettingsOpen(false);
                setToolsOpen(false);
                window.scrollTo({ top: 0 });
              }}
            />
          )}
          <details
            className="learning-tools"
            hidden={busy}
            open={toolsOpen}
            onToggle={(event) => {
              setToolsOpen(event.currentTarget.open);
            }}
          >
            <summary>学习设置</summary>
            <button
              className="text-button"
              onClick={() => {
                setView("learn");
                setPlanSettingsOpen(true);
                setToolsOpen(false);
                window.scrollTo({ top: 0 });
              }}
            >
              调整时间与重点
            </button>
            <button
              className="text-button"
              onClick={() => {
                setView("skills");
                setToolsOpen(false);
                window.scrollTo({ top: 0 });
              }}
            >
              选择专项练习
            </button>
            <button
              className="text-button"
              onClick={() => {
                setView("learn");
                setExplore(true);
                setToolsOpen(false);
                requestAnimationFrame(() =>
                  document
                    .querySelector(".home-explore")
                    ?.scrollIntoView({ block: "start" }),
                );
              }}
            >
              自己选词卡或短文
            </button>
            <button
              type="button"
              className="text-button"
              onClick={() => {
                const next = !soundOn;
                setSoundFxEnabled(next);
                setSoundOn(next);
                if (next) playCorrectChime();
              }}
            >
              学习提示音效：{soundOn ? "已开启" : "已静音"}
            </button>
          </details>
          {notice && (
            <p role="status" className="notice">
              {notice}
            </p>
          )}
          {abilityCourse ? (
            <NoticeTimeCourse
              direct={abilityCourse.direct}
              review={abilityCourse.review}
              onClose={() => {
                setAbilityCourse(null);
                setInTraining(false);
                setView("learn");
                setDataVersion((value) => value + 1);
                window.scrollTo({ top: 0 });
              }}
            />
          ) : grammarLaunch ? (
            <GrammarWorkspace
              launch={grammarLaunch}
              onClose={closeGrammar}
              onFocusChange={setGrammarFocused}
              onDataChanged={bumpDataVersion}
            />
          ) : wordForgeOpen ? (
            <WordForgeGame
              onClose={() => {
                setWordForgeOpen(false);
                setView("learn");
                setDataVersion((value) => value + 1);
                window.scrollTo({ top: 0 });
              }}
              onOpenWordFormDrill={() => {
                setWordForgeOpen(false);
                setDailySentence(false);
                setSkillEntry({ kind: "word-form", id: Date.now() });
                setView("skills");
                setDataVersion((value) => value + 1);
                window.scrollTo({ top: 0 });
              }}
            />
          ) : inspectorOpen ? (
            <NoticeInspectorGame
              onClose={() => {
                setInspectorOpen(false);
                setView("learn");
                setDataVersion((value) => value + 1);
                window.scrollTo({ top: 0 });
              }}
            />
          ) : miniMockOpen ? (
            <MiniMockExam
              onClose={() => {
                setMiniMockOpen(false);
                setView("learn");
                setDataVersion((value) => value + 1);
                window.scrollTo({ top: 0 });
              }}
              onPracticeSection={(section, lessonId) => {
                setMiniMockOpen(false);
                setDataVersion((value) => value + 1);
                if (section === "grammar") {
                  if (lessonId) startGrammar({ kind: "lesson", lessonId, daily: true });
                  else startGrammar({ kind: "recommended", daily: true });
                } else if (section === "word-form") {
                  setDailySentence(false);
                  setSkillEntry({ kind: "word-form", id: Date.now() });
                  setView("skills");
                } else if (section === "sentences") {
                  setDailySentence(true);
                  setInTraining(true);
                  setView("skills");
                } else if (section === "reading") {
                  setDailySentence(false);
                  setSkillEntry({ kind: "reading", id: Date.now() });
                  setView("skills");
                }
                window.scrollTo({ top: 0 });
              }}
            />
          ) : (
            <>
              <DailyPlan
                settingsOpen={planSettingsOpen}
                onCloseSettings={() => {
                  setPlanSettingsOpen(false);
                }}
                onRoadmap={() => {
                  setView("roadmap");
                  setToolsOpen(false);
                  window.scrollTo({ top: 0 });
                }}
                onDiagnostic={() => {
                  startGrammar({ kind: "diagnostic", daily: true });
                }}
                onStartDestination={launchStudyDestination}
                revision={dataVersion}
                active={view === "learn" && !inWordBank && !inCourse && !inTraining}
                onNavigate={(destination, taskId, direct) => {
                  setPlanSettingsOpen(false);
                  if (destination === "course") {
                    setAbilityCourse({
                      direct:
                        taskId.endsWith(":check") || taskId.endsWith(":review"),
                      review: taskId.endsWith(":review"),
                    });
                    setInTraining(true);
                    window.scrollTo({ top: 0 });
                    return;
                  }
                  if (destination === "sentences") {
                    setDailySentence(true);
                    setInTraining(true);
                    setView("skills");
                    window.scrollTo({ top: 0 });
                    return;
                  }
                  if (destination === "grammar") {
                    if (taskId && taskId !== "grammar")
                      startGrammar({ kind: "lesson", lessonId: taskId, daily: true });
                    else startGrammar({ kind: "recommended", daily: true });
                    return;
                  }
                  if (destination === "words") {
                    setExplore(true);
                    setWordEntry((value) => value + 1);
                  }
                  if (destination === "passages") {
                    setExplore(true);
                    if (direct) setPassageEntry((value) => value + 1);
                  }
                  if (destination === "skills") {
                    const kind =
                      taskId === "application"
                        ? "reading"
                        : taskId === "oral"
                          ? "oral-response"
                          : taskId;
                    if (
                      direct &&
                      [
                        "reading",
                        "listening",
                        "writing",
                        "cloze",
                        "word-form",
                        "oral-response",
                        "short-answer",
                      ].includes(kind)
                    )
                      setSkillEntry({ kind: kind as SkillKind, id: Date.now() });
                    setView("skills");
                  }
                  requestAnimationFrame(() => {
                    const target = document.getElementById(
                      destination === "skills"
                        ? `skill-${taskId === "application" ? "reading" : taskId === "oral" ? "oral-response" : taskId}`
                        : destination === "words"
                          ? "daily-words"
                          : "daily-passages",
                    );
                    target?.scrollIntoView({ block: "start" });
                    target?.focus({ preventScroll: true });
                  });
                }}
              />
              <StudyCheckinStrip
                active={
                  view === "learn" &&
                  !inCourse &&
                  !inWordBank &&
                  !abilityCourse &&
                  !grammarLaunch &&
                  !planSettingsOpen
                }
                revision={dataVersion}
                onOpenCollection={() => {
                  setView("collection");
                  setToolsOpen(false);
                  window.scrollTo({ top: 0 });
                }}
                onStart={launchStudyDestination}
              />
              {view === "roadmap" && (
                <OverallLearningRoute
                  onStart={openPlannedPractice}
                  onDiagnostic={() => {
                    setToolsOpen(false);
                    startGrammar({ kind: "diagnostic", daily: true });
                  }}
                />
              )}
              {view === "progress" && !inCourse && !inWordBank && (
                <>
                  <section className="home-intro">
                    <h1>我的进步</h1>
                    <p>每一步练习，都在累积段位、星级与真实能力。</p>
                  </section>
                  <GrowthProgress
                    key={`growth-progress-${dataVersion}`}
                    compact
                    onOpenCollection={() => {
                      setView("collection");
                      setToolsOpen(false);
                      window.scrollTo({ top: 0 });
                    }}
                    onStartMiniMock={() => {
                      setMiniMockOpen(true);
                      window.scrollTo({ top: 0 });
                    }}
                    onStartDestination={launchStudyDestination}
                  />
                  <WeakReviewHub
                    active
                    revision={dataVersion}
                    onStartWords={() => {
                      setView("learn");
                      setExplore(true);
                      setWordEntry((value) => value + 1);
                      window.scrollTo({ top: 0 });
                    }}
                    onStartGrammar={(lessonId) =>
                      startGrammar({ kind: "lesson", lessonId, daily: false })
                    }
                    onStartSkill={(kind) => {
                      setSkillEntry({ kind, id: Date.now() });
                      setView("skills");
                      window.scrollTo({ top: 0 });
                    }}
                    onStartSentences={() => {
                      setDailySentence(true);
                      setInTraining(true);
                      setView("skills");
                      window.scrollTo({ top: 0 });
                    }}
                  />
                  <LearningGoals
                    key={`goals-${dataVersion}`}
                    simple
                    active
                    onStartDestination={launchStudyDestination}
                    onContinue={() => {
                      setView("learn");
                      setToolsOpen(false);
                      window.scrollTo({ top: 0 });
                    }}
                  />
                  <WeeklyParentReport
                    active
                    revision={dataVersion}
                    onStartMiniMock={() => {
                      setMiniMockOpen(true);
                      window.scrollTo({ top: 0 });
                    }}
                  />
                  <button
                    className="text-button"
                    onClick={() => {
                      setView("roadmap");
                      window.scrollTo({ top: 0 });
                    }}
                  >
                    调整学习计划
                  </button>
                </>
              )}
              {view === "collection" && (
                <>
                  <section className="home-intro">
                    <h1>我的收藏与段位</h1>
                    <p>每一次认真坚持，都会点亮你的等级与专属徽章。</p>
                  </section>
                  <AchievementAlbum
                    key={`album-${accountId}-${dataVersion}`}
                    revision={dataVersion}
                    onStart={launchStudyDestination}
                  />
                  <CampusCollection key={`collection-${accountId}-${dataVersion}`} />
                </>
              )}
              {showExplore && (
                <details
                  className="home-explore"
                  hidden={view !== "learn" || (!inCourse && !inWordBank && !explore)}
                  open={inCourse || inWordBank || explore}
                  onToggle={(event) => {
                    if (view === "learn" && !inCourse && !inWordBank)
                      setExplore(event.currentTarget.open);
                  }}
                >
                  <summary hidden={view !== "learn" || inCourse || inWordBank}>
                    <span>自己选内容</span>
                    <small>短文、词卡和复习</small>
                  </summary>
                  {showPassages && (
                    <div id="daily-passages" tabIndex={-1}>
                      <PassageLearning
                        entryRequest={passageEntry}
                        key={dataVersion}
                        view="learn"
                        onActiveChange={courseActiveChange}
                      />
                    </div>
                  )}
                  {showWordBank && (
                    <div id="daily-words" tabIndex={-1}>
                      <WordBankLearning
                        key={`words-${dataVersion}`}
                        entryRequest={wordEntry}
                        onActiveChange={wordBankActiveChange}
                      />
                    </div>
                  )}
                </details>
              )}
              {view === "skills" && dailySentence && (
                <SentenceExpressionTraining
                  key={`daily-sentence-${dataVersion}`}
                  daily
                  onClose={() => {
                    setDailySentence(false);
                    setInTraining(false);
                    setView("learn");
                    setDataVersion((value) => value + 1);
                    window.scrollTo({ top: 0 });
                  }}
                />
              )}
              {view === "skills" && !dailySentence && (
                <SkillsTraining
                  entryRequest={skillEntry}
                  onDailyClose={() => {
                    setSkillEntry(null);
                    setInTraining(false);
                    setView("learn");
                    setDataVersion((value) => value + 1);
                    window.scrollTo({ top: 0 });
                  }}
                  key={dataVersion}
                  onActiveChange={setInTraining}
                />
              )}
              {view === "progress" && !inCourse && (
                <ProgressDetailsDrawer
                  active={view === "progress" && !inCourse}
                  inWordBank={inWordBank}
                  dataVersion={dataVersion}
                  serverBackupReady={serverBackupReady}
                  openBackupRequest={backupReviewRequest}
                  onResumeGrammar={() =>
                    startGrammar({ kind: "resume", daily: false })
                  }
                  onStartRecommendedGrammar={() =>
                    startGrammar({ kind: "recommended", daily: false })
                  }
                  onStartDiagnostic={() =>
                    startGrammar({ kind: "diagnostic", daily: false })
                  }
                  onStartLesson={(lesson, mode) =>
                    startGrammar({
                      kind: "lesson",
                      lessonId: lesson.id,
                      mode,
                      daily: false,
                    })
                  }
                  onDataChanged={bumpDataVersion}
                />
              )}
            </>
          )}
        </main>
      </LearningEntrance>
    </div>
  );
}
