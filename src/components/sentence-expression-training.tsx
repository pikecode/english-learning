"use client";
import { useEffect, useRef, useState, type RefObject } from "react";
import { localOwner } from "../modules/storage/identity";
import { sentenceTransaction } from "../modules/storage/sentence-store";
import { learningChangeEvent } from "../modules/storage/learning-store";
import { newLearningId } from "../modules/learning/id";
import { emptySentenceState, recordSentenceAttempt, recordSentenceReference, sentenceAttemptFact, sentenceCheck, sentenceExpressionKey, sentenceMirrorOwnerKey, sentenceReferenceRecent, sentenceVersionId, type SentenceAttempt } from "../modules/learning/sentence-expression-evidence";
import { nextSentenceTask, sentenceGoalProgress, sentenceProgress, sentenceTasks, sentenceTaskVersion } from "../modules/learning/sentence-expression";
import { sentenceDayGrowth, growthDay } from "../modules/learning/growth";
import { questionWords } from "../modules/learning/question-support";

function useSentenceRecords(busy?: RefObject<boolean>) {
  const [state, setState] = useState(emptySentenceState), [ready, setReady] = useState(false), [error, setError] = useState("");
  const owner = useRef("guest"), alive = useRef(false), refreshRef = useRef<() => void>(() => {});
  useEffect(() => {
    alive.current = true;
    let request = 0, controller: AbortController | null = null;
    try { owner.current = localOwner(); } catch { setError("句子记录暂时无法读取，请检查浏览器存储。"); setReady(true); return; }
    const refresh = () => {
      if (busy?.current) return;
      const current = ++request; controller?.abort(); controller = new AbortController();
      const currentController = controller, signal = controller.signal, timer = setTimeout(() => currentController.abort(), 5000);
      const active = () => alive.current && current === request && localOwner() === owner.current;
      void sentenceTransaction(owner.current, null, active, signal).then(value => { if (active()) { setState(value); setError(""); } })
        .catch(() => { if (alive.current && current === request) setError("句子记录暂时无法读取，原始记录未覆盖。请先导出核对或恢复备份。"); })
        .finally(() => { clearTimeout(timer); if (alive.current && current === request) setReady(true); });
    };
    refreshRef.current = refresh; refresh();
    const changed = (event: Event) => {
      if (event instanceof StorageEvent && event.key && ![sentenceExpressionKey, sentenceMirrorOwnerKey, "english-local-owner-v1", "english-grammar-restore-epoch-v1"].includes(event.key)) return;
      refresh();
    };
    window.addEventListener("storage", changed); window.addEventListener(learningChangeEvent, changed);
    return () => { alive.current = false; request++; controller?.abort(); window.removeEventListener("storage", changed); window.removeEventListener(learningChangeEvent, changed); };
  }, [busy]);
  function exportRaw() {
    try {
      if (localOwner() !== owner.current || localStorage.getItem(sentenceMirrorOwnerKey) !== owner.current) throw Error();
      const raw = localStorage.getItem(sentenceExpressionKey); if (raw === null) throw Error();
      const url = URL.createObjectURL(new Blob([JSON.stringify({ version: 1, kind: "unverified-sentence-records", exportedAt: new Date().toISOString(), raw }, null, 2)], { type: "application/json" }));
      const link = document.createElement("a"); link.href = url; link.download = "sentence-records-to-review.json"; link.click(); setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch { setError("当前身份的原始句子记录无法导出，请保留当前输入并检查备份。"); }
  }
  return { state, setState, ready, error, setError, owner, alive, refresh: () => refreshRef.current(), exportRaw };
}

function RecordIssue({ records }: { records: ReturnType<typeof useSentenceRecords> }) {
  return <div role="alert" className="notice"><p>{records.error}</p><button className="secondary" onClick={records.exportRaw}>导出原始句子记录</button><button className="text-button" onClick={records.refresh}>重新读取句子记录</button></div>;
}
export function SentenceExpressionEntry({ onStart }: { onStart: () => void }) {
  const records = useSentenceRecords();
  const progress = sentenceProgress(records.state), recommendation = nextSentenceTask(records.state);
  const history = [...new Map(records.state.attempts.map(event => [event.id, event])).values()].sort((a,b) => Date.parse(b.at)-Date.parse(a.at)||b.id.localeCompare(a.id));
  const [limit, setLimit] = useState(20);
  return <section className="goal-panel sentence-entry" aria-label="整句改写目标">
    <p className="eyebrow">从填一个词，到写完整句子</p><h2>把句子变一变</h2>
    <p>原句和中文一起看，练习否定句与一般疑问句。</p>
    {!records.ready ? <p role="status">正在读取句子练习记录…</p> : records.error ? <RecordIssue records={records} /> : <>
      <p>已练 {progress.attempted} / {progress.total} 题 · 未额外看提示参考吻合 {progress.unassistedMatched} 题</p>
      <button onClick={onStart}>开始整句改写</button>
      <p className="scope-note">{recommendation.reason}{recommendation.dueCount > 0 && ` 到期再练 ${recommendation.dueCount} 题。`}</p>
      <details className="sentence-goals"><summary>看看四个句型目标</summary><ul>{sentenceGoalProgress(records.state).map(goal => <li key={goal.id}><strong>{goal.label}</strong><span>未练 {goal.unattempted} · 待核对 {goal.pending} · 借助帮助吻合 {goal.assistedMatched} · 未额外看提示吻合 {goal.unassistedMatched} / {goal.total}</span></li>)}</ul></details>
      <details className="sentence-history"><summary>查看句子练习记录 · {history.length} 次</summary>
        {!history.length ? <p>实际提交保存后，原句和你的表达会留在这里。</p> : <><ol>{history.slice(0,limit).map(event => { const snapshot = records.state.versions[event.versionId]; return <li key={event.id}><strong>{snapshot.goalLabel} · {event.check === "matched" ? "参考吻合" : "待核对"}</strong><p lang="en">原句：{snapshot.original}</p><p>{snapshot.instruction}</p><p className="sentence-raw-answer" lang="en">你的表达：{event.text}</p><p lang="en">参考：{snapshot.modelAnswer}</p><small>{event.assisted ? "借助提示或近期看过参考" : "本次未额外查看提示"} · {new Date(event.at).toLocaleString("zh-CN", { timeZone: "Asia/Shanghai" })}（上海时间）</small></li>; })}</ol>{history.length > limit && <button className="secondary" onClick={() => setLimit(value => value+20)}>再看20条记录</button>}</>}
      </details>
    </>}
    <small>当前4类8题原创基础练习，参考吻合不等于正式评分或完整中考掌握。今日安排中与语法轮换，也可在这里单独练习。</small>
  </section>;
}

export default function SentenceExpressionTraining({ onClose, daily = false }: { onClose: () => void; daily?: boolean }) {
  const busy = useRef(false), records = useSentenceRecords(busy);
  const [index, setIndex] = useState(0), [answer, setAnswer] = useState(""), [helpOpen, setHelpOpen] = useState(false), [wordHelpOpen, setWordHelpOpen] = useState(false), [assisted, setAssisted] = useState(false);
  const [result, setResult] = useState<SentenceAttempt | null>(null), [saving, setSaving] = useState(false), [notice, setNotice] = useState(""), [reason, setReason] = useState("");
  const controller = useRef<AbortController | null>(null), generation = useRef(0), pending = useRef<SentenceAttempt | null>(null), initialized = useRef(false), top = useRef<HTMLElement | null>(null);
  const task = sentenceTasks[index], snapshot = sentenceTaskVersion(task), versionId = sentenceVersionId(snapshot);
  useEffect(() => () => { generation.current++; controller.current?.abort(); }, []);
  useEffect(() => { if (records.ready && !records.error && !initialized.current) { initialized.current = true; const next = nextSentenceTask(records.state); selectTask(next.index, next.reason); } }, [records.ready, records.error, records.state]);
  useEffect(() => {
    if (result && !records.state.attempts.some(event => event.id === result.id && sentenceAttemptFact(event) === sentenceAttemptFact(result))) {
      pending.current = null; setResult(null); setAssisted(true); setNotice("记录已被恢复版本替换，请重新确认；当前输入仍保留。");
    }
  }, [records.state, result]);
  function selectTask(next: number, nextReason = "选择一个小目标，按原句信息改写。", forceHelp = false) {
    if (busy.current || next < 0 || next >= sentenceTasks.length) return;
    generation.current++; pending.current = null;
    setIndex(next); setAnswer(""); setResult(null); setHelpOpen(false); setWordHelpOpen(false); setNotice(""); setReason(nextReason);
    const id = sentenceVersionId(sentenceTaskVersion(sentenceTasks[next])); setAssisted(forceHelp || sentenceReferenceRecent(records.state, id, Date.now()));
    requestAnimationFrame(() => top.current?.scrollIntoView({ block: "start" }));
  }
  async function write(change: Parameters<typeof sentenceTransaction>[1]) {
    if (busy.current || !records.ready || records.error) return null;
    busy.current = true; setSaving(true); setNotice("");
    const current = generation.current, owner = records.owner.current, abort = new AbortController(); controller.current = abort;
    const timeout = setTimeout(() => abort.abort(), 5000);
    const active = () => records.alive.current && generation.current === current && localOwner() === owner;
    try {
      const run = () => sentenceTransaction(owner, change, active, abort.signal);
      const next = navigator.locks ? await navigator.locks.request(`english-sentences:${owner}`, { signal: abort.signal }, run) : await run();
      if (!active()) { records.setError("账号已变化，请返回能力训练后重新进入。"); return null; }
      records.setState(next); return next;
    } catch (error) {
      if (records.alive.current && generation.current === current) { setNotice("本次句子记录尚未保存，请重试；当前输入仍保留。"); if (localOwner() !== owner) records.setError("账号已变化，请返回能力训练后重新进入。"); else if (error instanceof Error && /格式|冲突/.test(error.message)) records.setError("句子记录格式或事实需要核对，原始数据已保留。"); }
      return null;
    } finally { clearTimeout(timeout); busy.current = false; if (controller.current === abort) controller.current = null; if (records.alive.current) setSaving(false); }
  }
  async function showHelp(kind: "words" | "sentence" = "sentence") {
    if (kind === "sentence" && helpOpen) { setHelpOpen(false); return; }
    if (kind === "words" && wordHelpOpen) { setWordHelpOpen(false); return; }
    const next = await write(latest => recordSentenceReference(latest, snapshot, new Date().toISOString()));
    if (next) { setAssisted(true); if (kind === "sentence") setHelpOpen(true); else setWordHelpOpen(true); pending.current = null; }
  }
  async function submit() {
    if (!answer.trim() || result || busy.current) return;
    pending.current ??= { id: newLearningId(), at: new Date().toISOString(), versionId, text: answer, assisted, check: sentenceCheck(snapshot, answer), elapsedMs: null };
    const next = await write(latest => {
      const event = pending.current!;
      if (latest.attempts.some(previous => previous.id === event.id)) return recordSentenceAttempt(latest, snapshot, event);
      const actual = { ...event, assisted: event.assisted || sentenceReferenceRecent(latest, versionId, Date.parse(event.at)) };
      pending.current = actual; return recordSentenceAttempt(latest, snapshot, actual);
    });
    if (next && pending.current) {
      const saved = next.attempts.find(event => event.id === pending.current!.id)!;
      if (sentenceAttemptFact(saved) !== sentenceAttemptFact(pending.current)) return;
      setResult(saved); setAssisted(saved.assisted); setHelpOpen(false);
    }
  }
  function close() { generation.current++; controller.current?.abort(); onClose(); }
  const returnLabel = daily ? "返回今日学习" : "返回能力训练";
  if (!records.ready) return <section className="workspace" aria-label="整句改写练习"><button className="text-button" onClick={close}>{returnLabel}</button><p role="status">正在准备句子练习…</p></section>;
  if (records.error) return <section className="workspace" aria-label="整句改写练习"><button className="text-button" onClick={close}>{returnLabel}</button><RecordIssue records={records} />{answer && localOwner() === records.owner.current && <div className="lesson"><strong>尚未保存的输入</strong><p className="sentence-raw-answer" lang="en">{answer}</p></div>}</section>;
  if (!initialized.current) return <section className="workspace" aria-label="整句改写练习"><p role="status">正在选择本轮句子…</p></section>;
  const resultVersion = result ? records.state.versions[result.versionId] ?? snapshot : snapshot;
  return <section ref={top} className="workspace sentence-training" aria-label="整句改写练习">
    <button className="text-button" onClick={close}>{returnLabel}</button>
    <p className="eyebrow">整句改写 · {index+1} / {sentenceTasks.length} · {task.stage === "context-check" ? "换个生活情境" : "基础句型"}</p>
    <h1>{task.goalLabel}</h1><p className="scope-note" aria-label="本题安排">{reason}</p>
    <label className="sentence-task-choice">选择练习<select aria-label="选择练习" disabled={saving} value={index} onChange={event => selectTask(Number(event.target.value))}>{sentenceTasks.map((item, position) => <option key={item.id} value={position}>{position+1}. {item.goalLabel} · {item.stage === "context-check" ? "换情境" : "基础"}</option>)}</select></label>
    <div className="sentence-original"><p lang="en">{task.original}</p><p>{task.translation}</p></div>
    <p><strong>{task.instruction}</strong></p>
    {!result && <><button className="text-button" disabled={saving} onClick={() => void showHelp("words")}>{wordHelpOpen ? "收起原句词义" : "先读懂原句里的词"}</button>{wordHelpOpen && <dl className="question-word-list sentence-word-help">{questionWords(task.original).map(word => <div key={word.word.toLowerCase()}><dt lang="en">{word.word}</dt><dd>{word.meaning ?? "可结合原句中文理解"}</dd></div>)}</dl>}</>}
    {!result && <><button className="text-button" disabled={saving} onClick={() => void showHelp()}>{helpOpen ? "收起句型提示" : "需要一点句型提示"}</button>{helpOpen && <div className="lesson sentence-hint"><p>{task.explanation}</p><p lang="en">{task.modelAnswer}</p><small>这次已看提示，收起后仍保留帮助标记。</small></div>}</>}
    <form onSubmit={event => { event.preventDefault(); void submit(); }}>
      <label htmlFor="sentence-answer">改写后的完整句子</label>
      <textarea id="sentence-answer" maxLength={400} rows={3} autoCapitalize="sentences" autoComplete="off" spellCheck={false} disabled={saving || result !== null} value={answer} onChange={event => { if (!busy.current) { setAnswer(event.target.value); pending.current = null; } }} />
      <button disabled={saving || result !== null || !answer.trim()}>{saving ? "正在保存句子…" : "检查并保存句子"}</button>
    </form>
    {notice && <p className="notice" role="status">{notice}</p>}
    {result && <div className="feedback sentence-feedback" role="status"><h2>{result.check === "matched" ? "与参考句吻合" : "表达已留下，看看参考"}</h2><p>{result.check === "matched" ? "你按要求完成了一整句。" : "这句暂记为待核对；没有命中参考，不代表所有其他表达都错。"}</p><p lang="en">参考：{resultVersion.modelAnswer}</p><p>{resultVersion.explanation}</p><p>{result.assisted ? "这次使用过提示或近期看过参考，之后再独立试试。" : "这次未额外查看句型提示。"}</p>
      <p className="growth-receipt" aria-label="本题成长记录">学习日 {growthDay(Date.parse(result.at))} · 本题已记 {sentenceDayGrowth(records.state,resultVersion.taskId,Date.parse(result.at),Date.now())} 成长点，重复不叠加。求助不扣点。</p>
      {result.check !== "matched" && <button onClick={() => selectTask(index,"看懂参考，再把这句完整写一次。",true)}>看懂了，再试这句</button>}
      {daily ? <button onClick={close}>完成这一步，回到今日学习</button> : <button className={result.check === "matched" ? "" : "secondary"} onClick={() => { const next = nextSentenceTask(records.state); selectTask(next.index,next.reason); }}>{result.check === "matched" ? "继续下一句" : "先换一句"}</button>}
    </div>}
    <small>参考核对不是自动中考评分。单纯阅读或查看提示不计完成；本轮未测量用时。</small>
  </section>;
}
