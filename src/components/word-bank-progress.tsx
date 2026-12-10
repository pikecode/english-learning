"use client";
import { useEffect, useState } from "react";
import {
  bankFoundationProgress,
  bankProgressMeta,
  bankStageTextMeta,
  emptyWordBank,
  nearbyWordGoalMeta,
  readWordBank,
  wordBankKey,
  wordStageDistributionMeta,
  type WordBankFilter,
  type WordBankState,
} from "../modules/learning/word-bank-meta";
import {
  filterCatalogEntries,
  loadWordBankCatalog,
  type WordBankCatalog,
} from "../modules/learning/word-bank-shards";
import { learningChangeEvent } from "../modules/storage/learning-store";
const dateLabel = (at: number) => new Date(at).toLocaleDateString("zh-CN", { timeZone: "Asia/Shanghai" });
export default function WordBankProgress({ active }: { active: boolean }) {
  const [state, setState] = useState<WordBankState>(emptyWordBank);
  const [now, setNow] = useState(0);
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState(false);
  const [filter, setFilter] = useState<WordBankFilter>("all");
  const [group, setGroup] = useState("");
  const [query, setQuery] = useState("");
  const [expanded, setExpanded] = useState(false);
  const [catalog, setCatalog] = useState<WordBankCatalog | null>(null);
  const [catalogError, setCatalogError] = useState(false);

  useEffect(() => {
    if (!active) { setReady(false); setExpanded(false); return; }
    const load = () => {
      try {
        const value = readWordBank(localStorage.getItem(wordBankKey));
        if (!value) throw Error("Invalid word-card data");
        setState(value);
        setNow(Date.now());
        setFailed(false);
      } catch { setFailed(true); setExpanded(false); }
      setReady(true);
    };
    load();
    window.addEventListener(learningChangeEvent, load);
    window.addEventListener("storage", load);
    window.addEventListener("focus", load);
    return () => {
      window.removeEventListener(learningChangeEvent, load);
      window.removeEventListener("storage", load);
      window.removeEventListener("focus", load);
    };
  }, [active]);

  useEffect(() => {
    if (!active || !expanded || catalog) return;
    let cancelled = false;
    setCatalogError(false);
    void loadWordBankCatalog()
      .then((loaded) => { if (!cancelled) setCatalog(loaded); })
      .catch(() => { if (!cancelled) setCatalogError(true); });
    return () => { cancelled = true; };
  }, [active, expanded, catalog]);

  const nearby = nearbyWordGoalMeta(state);
  const distribution = wordStageDistributionMeta(state, now);
  const foundation = bankFoundationProgress(state);
  const stats = bankProgressMeta(state, now);
  const entries = active && expanded && catalog ? filterCatalogEntries(catalog, state, now, filter, group, query) : [];
  return <section className="workspace word-bank" aria-label="词卡学习进度">
    <h2>词卡学习进度</h2>
    {!ready ? <p>正在读取词卡进度…</p> : failed ? <p role="status">词卡进度暂时无法读取，请先在学习数据与备份中检查记录。</p> : <>
      <div className="word-nearby-goal">
        <p className="eyebrow">先看离你更近的一步</p>
        <h3>{nearby.complete ? "基础词已通过阶段检查" : nearby.phase === "learn" ? `再认识 ${nearby.remaining} 个基础词` : `再有 ${nearby.remaining} 个基础词通过阶段检查`}</h3>
        <progress aria-label="下一小段词卡目标" value={nearby.value} max={nearby.size} />
        <p>这一小段 {nearby.value} / {nearby.size} · 基础路径累计{nearby.phase === "learn" ? "认读" : "阶段通过"} {nearby.count} / {nearby.total}</p>
        <small>{nearby.phase === "learn" ? "先认识，再间隔检查，不用一次记住全部。" : "按到期节奏慢慢巩固，不必今天完成。"}</small>
      </div>
      <dl className="word-stage-distribution" aria-label="词卡阶段分布">
        {[["未开始", distribution.unseen], ["待阶段检查", distribution.waiting], ["已过词义", distribution.meaning], ["已过拼写", distribution.spelling], ["阶段通过", distribution.consolidated]].map(([label, count]) => <div key={label}><dt>{label}</dt><dd>{count}</dd></div>)}
      </dl>
      {distribution.latestHelp > 0 && <p className="scope-note">其中 {distribution.latestHelp} 个词最近借助了帮助，之后再独立试试；不是额外增加的词数。</p>}
      <p>已学 {stats.started} / {stats.total} · 阶段复测通过 {stats.consolidated} · 到期 {stats.due}</p>
      <p>基础路径已学 {foundation.started} / {foundation.total} · 阶段复测通过 {foundation.consolidated}</p>
      <label className="word-bank-goal">本批阶段复测目标<progress value={stats.consolidated} max={stats.total} /></label>
      <p>还有 {stats.unseen} 个词未开始，{stats.working} 个词正在巩固。距离本批阶段目标还差 {stats.total - stats.consolidated} 个词通过三阶段检查。</p>
      <p className="scope-note">阶段目标需要间隔日期完成词义、拼写、词义检查，通过后仍会复习。仅统计当前已提供的词卡课程，不代表完整中考词汇覆盖。</p>
      {stats.due > 0 ? <p>今天有 {stats.due} 个到期词，今日学习中的词卡会优先安排它们。</p> : stats.nextDue && <p>下次词卡复习：{dateLabel(stats.nextDue)}（上海时间）。</p>}
      <details open={expanded} onToggle={event => setExpanded(event.currentTarget.open)}>
        <summary>看看每个词到了哪一步</summary>
        {active && expanded && (
          catalogError ? <p role="status">词卡目录加载失败，请稍后重试。</p>
          : !catalog ? <p role="status">正在加载词卡目录…</p>
          : <>
            <div className="word-bank-filters">
              <label>学习状态<select aria-label="学习状态" value={filter} onChange={event => setFilter(event.target.value as WordBankFilter)}>
                <option value="all">全部词卡</option><option value="unseen">尚未学习</option><option value="working">正在巩固</option><option value="consolidated">阶段复测通过</option><option value="due">今天到期</option>
              </select></label>
              <label>词卡主题<select aria-label="词卡主题" value={group} onChange={event => setGroup(event.target.value)}>
                <option value="">全部主题</option>{catalog.groups.map(item => <option value={item} key={item}>{item}</option>)}
              </select></label>
              <label>查找单词或词义<input type="search" value={query} onChange={event => setQuery(event.target.value)} placeholder="如 red 或 红色" /></label>
            </div>
            <p role="status">显示 {entries.length} / {stats.total} 个词卡</p>
            {entries.length === 0 ? <p>没有符合当前条件的词卡，可以调整状态、主题或搜索内容。</p> : <ul className="word-bank-progress-list">
              {entries.map(entry => {
                const evidence = state.entries[entry.id];
                return <li key={entry.id} data-word-id={entry.id}>
                  <div><strong lang="en">{entry.term}</strong><span>{entry.meaning}</span><small>{entry.group}</small></div>
                  <p>{bankStageTextMeta(evidence)}</p>
                  {evidence && <small>阶段 {evidence[2]} / 3 · {evidence[1] <= now ? "今天可以复习" : `下次 ${dateLabel(evidence[1])}`}</small>}
                </li>;
              })}
            </ul>}
          </>
        )}
      </details>
    </>}
  </section>;
}
