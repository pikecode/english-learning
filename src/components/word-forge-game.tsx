"use client";
import { useRef, useState } from "react";
import {
  buildWordForgeOrders,
  forgeShifts,
  type ForgeOption,
  type ForgeOrder,
  type ForgeShiftId,
} from "../modules/learning/word-forge";
import { appendSkillRecord } from "../modules/learning/skills";
import { newLearningId } from "../modules/learning/id";
import { localOwner } from "../modules/storage/identity";
import { writeLearningItem } from "../modules/storage/learning-store";
import { runWithOwnerLock } from "../modules/client/locked-storage";
import {
  playCorrectChime,
  playUnlockFanfare,
} from "../modules/client/sound-fx";
import StudyIcon from "./study-icons";

interface OrderResult {
  order: ForgeOrder;
  picked: ForgeOption;
  correct: boolean;
}

export default function WordForgeGame({
  onClose,
  onOpenWordFormDrill,
}: {
  onClose: () => void;
  onOpenWordFormDrill: () => void;
}) {
  const [shiftId, setShiftId] = useState<ForgeShiftId | null>(null);
  const [roundIndex, setRoundIndex] = useState(0);
  const [orders, setOrders] = useState<ForgeOrder[]>([]);
  const [index, setIndex] = useState(0);
  const [picked, setPicked] = useState<ForgeOption | null>(null);
  const [combo, setCombo] = useState(0);
  const [results, setResults] = useState<OrderResult[]>([]);
  const [finished, setFinished] = useState(false);
  const savingRef = useRef(false);

  function startShift(id: ForgeShiftId, nextRound = 0) {
    const nextOrders = buildWordForgeOrders(id, nextRound);
    setShiftId(id);
    setRoundIndex(nextRound);
    setOrders(nextOrders);
    setIndex(0);
    setPicked(null);
    setCombo(0);
    setResults([]);
    setFinished(false);
    window.scrollTo({ top: 0 });
  }

  async function recordWordFormPractice(order: ForgeOrder, chosen: ForgeOption) {
    if (savingRef.current) return;
    savingRef.current = true;
    try {
      const owner = localOwner();
      await runWithOwnerLock(`english-skills-write:${owner}`, () => {
        const next = appendSkillRecord(localStorage.getItem("english-skills-v1"), {
          id: newLearningId(),
          kind: "word-form",
          taskId: order.taskId,
          at: new Date().toISOString(),
          text: chosen.text,
          correct: chosen.isCorrect,
          // Selecting from 4 word-form parts is scaffolded practice (never fakes unassisted typed recall)
          assisted: true,
        });
        writeLearningItem("english-skills-v1", JSON.stringify(next));
      });
    } catch {
      /* Preserve game flow even if storage is unavailable or corrupted */
    } finally {
      savingRef.current = false;
    }
  }

  function handlePick(option: ForgeOption) {
    if (picked || !orders[index]) return;
    const currentOrder = orders[index];
    setPicked(option);
    if (option.isCorrect) {
      playCorrectChime();
      setCombo((c) => c + 1);
    } else {
      setCombo(0);
    }
    setResults((prev) => [
      ...prev,
      { order: currentOrder, picked: option, correct: option.isCorrect },
    ]);
    void recordWordFormPractice(currentOrder, option);
  }

  function nextOrder() {
    if (index + 1 >= orders.length) {
      const score = results.filter((r) => r.correct).length;
      if (score >= 4) playUnlockFanfare();
      setFinished(true);
      window.scrollTo({ top: 0 });
      return;
    }
    setIndex((i) => i + 1);
    setPicked(null);
  }

  const current = orders[index];
  const score = results.filter((r) => r.correct).length;

  function renderSentenceWithSlot(order: ForgeOrder, chosen: ForgeOption | null) {
    const parts = order.template.split("____");
    if (parts.length < 2) return order.template;
    return (
      <>
        {parts[0]}
        <span
          className={`forge-slot${
            chosen ? (chosen.isCorrect ? " is-right" : " is-wrong") : ""
          }`}
        >
          {chosen ? chosen.text : `(${order.baseWord} ?)`}
        </span>
        {parts.slice(1).join("____")}
      </>
    );
  }

  return (
    <section className="workspace forge-workspace" aria-label="词形拼装工坊">
      <button type="button" className="text-button" onClick={onClose}>
        返回今日学习
      </button>

      {!shiftId ? (
        <div className="forge-lobby">
          <div className="game-hero-badge">
            <StudyIcon name="word-form" size={18} />
            <span>情景微玩法 · 上海中考词形转换 100 词</span>
          </div>
          <h1>词形拼装工坊</h1>
          <p className="scope-note">
            校园里的句子缺了正确词形零件！选对零件交付订单，拼错会看到搞笑的词义跑偏现场——笑着记住中考最稳的 8 分词形规则。
          </p>
          <div className="forge-shift-list">
            {forgeShifts.map((shift) => (
              <article key={shift.id} className="forge-shift-card">
                <div>
                  <h2>{shift.title}</h2>
                  <p>{shift.subtitle}</p>
                </div>
                <button
                  type="button"
                  className="course-primary"
                  onClick={() => startShift(shift.id, 0)}
                >
                  接 5 张单开工
                </button>
              </article>
            ))}
          </div>
        </div>
      ) : finished ? (
        <div className="forge-summary">
          <div className="flash-done-banner">
            <span className="flash-done-icon" aria-hidden="true">
              <StudyIcon name="trophy" size={24} />
            </span>
            <div>
              <h1>
                {score === orders.length
                  ? "满分交付！5 / 5 零件全部严丝合缝"
                  : `本班交付完成：准确 ${score} / ${orders.length} 单`}
              </h1>
              <p>
                每次拼装都已记入词形练习记录；想练考场手写拼写，可以去「词形转换」独立检验！
              </p>
            </div>
          </div>

          <ul className="forge-result-list">
            {results.map((item) => (
              <li
                key={item.order.taskId}
                className={item.correct ? "is-correct" : "is-wrong"}
              >
                <div className="forge-res-top">
                  <strong lang="en">
                    {item.order.baseWord} → {item.order.modelAnswer}
                  </strong>
                  <span>{item.correct ? "精准交付 ✓" : `误拼：${item.picked.text}`}</span>
                </div>
                <small>{item.order.explanation}</small>
              </li>
            ))}
          </ul>

          <div className="grammar-result-actions">
            <button
              type="button"
              className="course-primary"
              onClick={() => startShift(shiftId, roundIndex + 1)}
            >
              再接 5 张新单 →
            </button>
            <button
              type="button"
              className="secondary"
              onClick={onOpenWordFormDrill}
            >
              去手写独立检验
            </button>
            <button type="button" className="text-button" onClick={onClose}>
              回到今日学习
            </button>
          </div>
        </div>
      ) : (
        current && (
          <div className="forge-stage">
            <div className="flash-head-row">
              <span className="quest-progress-pill">
                工坊订单 {index + 1} / {orders.length} · {current.categoryLabel}
              </span>
              {combo >= 2 && <span className="combo-pill">连对 {combo} 单</span>}
            </div>
            <progress value={index + Number(Boolean(picked))} max={orders.length} />

            <div className="forge-order-ticket">
              <div className="forge-customer-row">
                <span className="forge-customer-tag">来单：{current.customerRole}</span>
                <span className="forge-raw-chip">
                  原料词 <strong lang="en">{current.baseWord}</strong>（{current.baseMeaning}）
                </span>
              </div>
              <p className="forge-sentence" lang="en">
                {renderSentenceWithSlot(current, picked)}
              </p>
              <p className="forge-zh">{current.translation}</p>
            </div>

            <div className="forge-rack" role="group" aria-label="选择正确词形零件">
              {current.options.map((opt) => {
                const isSelected = picked?.text === opt.text;
                const stateClass = !picked
                  ? ""
                  : opt.isCorrect
                    ? " is-right"
                    : isSelected
                      ? " is-wrong"
                      : "";
                return (
                  <button
                    key={opt.text}
                    type="button"
                    className={`forge-part-btn${stateClass}`}
                    disabled={Boolean(picked)}
                    onClick={() => handlePick(opt)}
                  >
                    <strong lang="en">{opt.text}</strong>
                    {picked && <small>{opt.tag}</small>}
                  </button>
                );
              })}
            </div>

            {picked && (
              <div
                className={`forge-consequence ${picked.isCorrect ? "is-right" : "is-wrong"}`}
                role="status"
              >
                <strong>
                  {picked.isCorrect ? "交付成功！" : "哎呀，拼装翻车现场："}
                </strong>
                <p>{picked.consequence}</p>
                <small>规则速记：{current.explanation}</small>
                <button
                  type="button"
                  className="course-primary"
                  onClick={nextOrder}
                >
                  {index + 1 >= orders.length ? "查看本班战报" : "接下一张单 →"}
                </button>
              </div>
            )}
          </div>
        )
      )}
    </section>
  );
}
