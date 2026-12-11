"use client";
import { useEffect, useRef, useState } from "react";
import {
  inspectorCases,
  type InspectorCase,
  type InspectorField,
} from "../modules/learning/notice-inspector";
import { appendSkillRecord } from "../modules/learning/skills";
import { newLearningId } from "../modules/learning/id";
import { localOwner } from "../modules/storage/identity";
import { writeLearningItem } from "../modules/storage/learning-store";
import { runWithOwnerLock } from "../modules/client/locked-storage";
import {
  claimLearningAudio,
  listenForOtherAudio,
} from "../modules/learning/audio-control";
import { readAudioSpeed } from "../modules/client/audio-player";
import {
  playCorrectChime,
  playUnlockFanfare,
} from "../modules/client/sound-fx";
import AudioSpeedToggle from "./audio-speed-toggle";
import StudyIcon from "./study-icons";

interface FieldAudit {
  status: "passed" | "fixed" | "missed";
  story: string;
  finalValue: string;
}

export default function NoticeInspectorGame({
  onClose,
}: {
  onClose: () => void;
}) {
  const [activeCase, setActiveCase] = useState<InspectorCase | null>(null);
  const [selectedFieldId, setSelectedFieldId] = useState<string | null>(null);
  const [pickingFix, setPickingFix] = useState(false);
  const [audits, setAudits] = useState<Record<string, FieldAudit>>({});
  const [showScript, setShowScript] = useState(false);
  const [playing, setPlaying] = useState(false);
  const [audioNote, setAudioNote] = useState("");
  const [clearedCaseIds, setClearedCaseIds] = useState<string[]>([]);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const savingRef = useRef(false);

  function stopAudio() {
    const clip = audioRef.current;
    if (clip) {
      clip.onended = null;
      clip.onerror = null;
      clip.pause();
    }
    setPlaying(false);
  }

  useEffect(() => {
    const off = listenForOtherAudio("skills", stopAudio);
    return () => {
      off();
      stopAudio();
    };
  }, []);

  function playBroadcast(targetCase: InspectorCase) {
    claimLearningAudio("skills");
    stopAudio();
    setAudioNote("");
    const clip = audioRef.current ?? new Audio();
    audioRef.current = clip;
    clip.src = new URL(targetCase.audio, window.location.href).href;
    clip.playbackRate = readAudioSpeed();
    clip.onended = () => setPlaying(false);
    clip.onerror = () => {
      setPlaying(false);
      setAudioNote("音频暂时无法播放，可以点下方「查看广播文字稿」继续核对。");
    };
    void clip
      .play()
      .then(() => {
        if (!clip.paused) setPlaying(true);
      })
      .catch(() => {
        setPlaying(false);
        setAudioNote("请再点一次「播放校园广播」收听，或打开文字稿辅助。");
      });
  }

  function openCase(item: InspectorCase) {
    stopAudio();
    setActiveCase(item);
    setSelectedFieldId(item.fields[0]?.id ?? null);
    setPickingFix(false);
    setAudits({});
    setShowScript(false);
    setAudioNote("");
    window.scrollTo({ top: 0 });
  }

  async function recordListeningAudit(field: InspectorField, ok: boolean, value: string) {
    if (savingRef.current) return;
    savingRef.current = true;
    try {
      const owner = localOwner();
      await runWithOwnerLock(`english-skills-write:${owner}`, () => {
        const next = appendSkillRecord(localStorage.getItem("english-skills-v1"), {
          id: newLearningId(),
          kind: "listening",
          taskId: field.taskId,
          at: new Date().toISOString(),
          text: value,
          correct: ok,
          assisted: true,
        });
        writeLearningItem("english-skills-v1", JSON.stringify(next));
      });
    } catch {
      /* Keep game responsive if storage is unavailable */
    } finally {
      savingRef.current = false;
    }
  }

  function finishFieldAudit(
    field: InspectorField,
    audit: FieldAudit,
    ok: boolean,
  ) {
    if (!activeCase) return;
    const nextAudits = { ...audits, [field.id]: audit };
    setAudits(nextAudits);
    setPickingFix(false);
    void recordListeningAudit(field, ok, audit.finalValue);

    const allDone = activeCase.fields.every((f) => Boolean(nextAudits[f.id]));
    if (allDone) {
      playUnlockFanfare();
      setClearedCaseIds((prev) =>
        prev.includes(activeCase.id) ? prev : [...prev, activeCase.id],
      );
    } else if (ok) {
      playCorrectChime();
    }
  }

  function judgePass(field: InspectorField) {
    if (audits[field.id]) return;
    if (!field.hasDefect) {
      finishFieldAudit(
        field,
        {
          status: "passed",
          story: field.fixSuccessStory,
          finalValue: field.correctValue,
        },
        true,
      );
    } else {
      finishFieldAudit(
        field,
        {
          status: "missed",
          story: field.passFailStory,
          finalValue: field.posterValue,
        },
        false,
      );
    }
  }

  function judgeObject(field: InspectorField) {
    if (audits[field.id]) return;
    if (!field.hasDefect) {
      finishFieldAudit(
        field,
        {
          status: "missed",
          story: field.falseObjectStory,
          finalValue: field.correctValue,
        },
        false,
      );
      return;
    }
    setPickingFix(true);
  }

  function pickCorrection(field: InspectorField, choice: string) {
    if (audits[field.id]) return;
    const ok = choice === field.correctValue;
    finishFieldAudit(
      field,
      {
        status: ok ? "fixed" : "missed",
        story: ok
          ? field.fixSuccessStory
          : `差点就抓对了！广播原话是 “${field.evidenceEn}”，正确信息是 ${field.correctValue}。`,
        finalValue: choice,
      },
      ok,
    );
  }

  const selectedField =
    activeCase?.fields.find((f) => f.id === selectedFieldId) ?? null;
  const auditedCount = activeCase
    ? activeCase.fields.filter((f) => Boolean(audits[f.id])).length
    : 0;
  const caseDone = Boolean(activeCase && auditedCount === activeCase.fields.length);
  const caseCorrect = activeCase
    ? activeCase.fields.filter((f) => {
        const a = audits[f.id];
        return a && (a.status === "fixed" || a.status === "passed");
      }).length
    : 0;

  return (
    <section className="workspace inspector-workspace" aria-label="校园情报核对官">
      <button
        type="button"
        className="text-button"
        onClick={() => {
          stopAudio();
          onClose();
        }}
      >
        返回今日学习
      </button>

      {!activeCase ? (
        <div className="inspector-lobby">
          <div className="game-hero-badge">
            <StudyIcon name="course" size={18} />
            <span>情景微玩法 · 真实英文广播抓破绽</span>
          </div>
          <h1>校园情报核对官</h1>
          <p className="scope-note">
            旧海报上混进了过时和写错的信息！听真实英文校园广播，逐栏判断「没错放行 ✓」还是「有破绽！拍桌纠错」——专门攻克上海中考听力转折与否定陷阱。
          </p>
          <div className="inspector-case-list">
            {inspectorCases.map((item) => {
              const cleared = clearedCaseIds.includes(item.id);
              return (
                <article
                  key={item.id}
                  className={`inspector-case-card${cleared ? " is-cleared" : ""}`}
                >
                  <div className="inspector-case-head">
                    <span className="inspector-case-code">{item.code}</span>
                    {cleared && <span className="cap-pill is-gold">已侦破 ✓</span>}
                  </div>
                  <h2>{item.title}</h2>
                  <p>{item.brief}</p>
                  <button
                    type="button"
                    className="course-primary"
                    onClick={() => openCase(item)}
                  >
                    {cleared ? "重新核查此案" : "接手本案 →"}
                  </button>
                </article>
              );
            })}
          </div>
        </div>
      ) : (
        <div className="inspector-stage">
          <div className="flash-head-row">
            <span className="quest-progress-pill">
              {activeCase.code} · 已核对 {auditedCount} / {activeCase.fields.length} 栏
            </span>
            <button
              type="button"
              className="text-button"
              onClick={() => {
                stopAudio();
                setActiveCase(null);
              }}
            >
              切换案件
            </button>
          </div>
          <h1>{activeCase.title}</h1>
          <p className="scope-note">{activeCase.brief}</p>

          <div className="inspector-audio-box">
            <button
              type="button"
              className={`course-listen-button word-listen-button${playing ? " is-playing" : ""}`}
              onClick={() =>
                playing ? stopAudio() : playBroadcast(activeCase)
              }
            >
              <StudyIcon name="course" size={22} />
              <span>{playing ? "正在播放校园广播（点击暂停）" : "播放校园广播"}</span>
            </button>
            <div className="inspector-audio-tools">
              <AudioSpeedToggle disabled={playing} />
              <button
                type="button"
                className="text-button"
                onClick={() => setShowScript((v) => !v)}
              >
                {showScript ? "收起广播文字稿" : "听不清？看文字稿"}
              </button>
            </div>
            {audioNote && <p role="status" className="scope-note">{audioNote}</p>}
            {showScript && (
              <div className="inspector-script-card">
                <p lang="en">{activeCase.transcriptEn}</p>
                <small>{activeCase.transcriptZh}</small>
              </div>
            )}
          </div>

          <div className="inspector-poster" aria-label="待核对校园海报">
            <div className="inspector-poster-head">
              <strong>校园公告牌（点击任一栏核对）</strong>
              <small>逐栏盖章放行或拍桌改错</small>
            </div>
            <div className="inspector-field-list">
              {activeCase.fields.map((field) => {
                const audit = audits[field.id];
                const isSelected = selectedFieldId === field.id;
                return (
                  <button
                    key={field.id}
                    type="button"
                    className={`inspector-field-row${isSelected ? " is-selected" : ""}${audit ? ` is-${audit.status}` : ""}`}
                    onClick={() => {
                      setSelectedFieldId(field.id);
                      setPickingFix(false);
                    }}
                  >
                    <div>
                      <small>{field.label}</small>
                      <strong lang="en">
                        {audit?.status === "fixed"
                          ? field.correctValue
                          : field.posterValue}
                      </strong>
                      {audit?.status === "fixed" ? (
                        <span className="inspector-strike" lang="en">
                          原：{field.posterValue}
                        </span>
                      ) : (
                        <span className="inspector-field-zh">{field.posterZh}</span>
                      )}
                    </div>
                    <span className="inspector-stamp">
                      {!audit
                        ? "待核对"
                        : audit.status === "passed"
                          ? "核准放行 ✓"
                          : audit.status === "fixed"
                            ? "已纠错 ✓"
                            : "漏判"}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {selectedField && !audits[selectedField.id] && (
            <div className="inspector-verdict-panel" aria-label="核对操作台">
              <p className="inspector-verdict-title">
                核对「{selectedField.label}」：海报写着{" "}
                <strong lang="en">{selectedField.posterValue}</strong>
              </p>
              {!pickingFix ? (
                <div className="inspector-verdict-buttons">
                  <button
                    type="button"
                    className="inspector-pass-btn"
                    onClick={() => judgePass(selectedField)}
                  >
                    没错，盖章放行 ✓
                  </button>
                  <button
                    type="button"
                    className="inspector-object-btn"
                    onClick={() => judgeObject(selectedField)}
                  >
                    有破绽！拍桌纠错
                  </button>
                </div>
              ) : (
                <div className="inspector-fix-box">
                  <p>拍桌成功！广播里的正确信息是哪一项？</p>
                  <div className="flash-choices-grid">
                    {selectedField.correctChoices.map((choice) => (
                      <button
                        key={choice}
                        type="button"
                        className="flash-choice-btn"
                        onClick={() => pickCorrection(selectedField, choice)}
                      >
                        <span lang="en">{choice}</span>
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {selectedField && audits[selectedField.id] && (
            <div
              className={`forge-consequence ${audits[selectedField.id].status === "missed" ? "is-wrong" : "is-right"}`}
              role="status"
            >
              <strong>
                {audits[selectedField.id].status === "missed"
                  ? "现场翻车回放："
                  : "核对准确！"}
              </strong>
              <p>{audits[selectedField.id].story}</p>
              <small lang="en">广播依据：{selectedField.evidenceEn}</small>
            </div>
          )}

          {caseDone && (
            <div className="inspector-summary">
              <div className="flash-done-banner">
                <span className="flash-done-icon" aria-hidden="true">
                  <StudyIcon name="trophy" size={24} />
                </span>
                <div>
                  <h2>
                    {caseCorrect === activeCase.fields.length
                      ? "全栏零失误！本案完美侦破"
                      : `核查结案：准确判断 ${caseCorrect} / ${activeCase.fields.length} 栏`}
                  </h2>
                  <p>所有核对记录已保存，继续下一桩校园广播案吧！</p>
                </div>
              </div>
              <div className="grammar-result-actions">
                {(() => {
                  const nextIdx =
                    (inspectorCases.findIndex((c) => c.id === activeCase.id) + 1) %
                    inspectorCases.length;
                  const nextCase = inspectorCases[nextIdx];
                  return (
                    <button
                      type="button"
                      className="course-primary"
                      onClick={() => openCase(nextCase)}
                    >
                      接下一案：{nextCase.title} →
                    </button>
                  );
                })()}
                <button
                  type="button"
                  className="secondary"
                  onClick={() => {
                    stopAudio();
                    onClose();
                  }}
                >
                  回到今日学习
                </button>
              </div>
            </div>
          )}
        </div>
      )}
    </section>
  );
}
