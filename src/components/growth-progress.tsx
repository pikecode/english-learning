"use client";
import { useEffect, useRef, useState } from "react";
import { readCommittedGrowth } from "../modules/storage/growth-reader";
import { localOwner } from "../modules/storage/identity";
import type { learningGrowth } from "../modules/learning/growth";
import {
  computeStudyRank,
  computeStudyRhythm,
  type StudyRhythmSummary,
} from "../modules/learning/study-rhythm";
import StudyIcon from "./study-icons";
export default function GrowthProgress({ compact=false, receipt=false, chip=false, onOpenRank }: { compact?:boolean; receipt?:boolean; chip?:boolean; onOpenRank?:()=>void }) {
  const [value,setValue]=useState<ReturnType<typeof learningGrowth>|null>(null),[failed,setFailed]=useState(false);
  const [rhythm,setRhythm]=useState<StudyRhythmSummary|null>(null);
  const request=useRef(0);
  useEffect(()=>{
    let alive=true,controller:AbortController|null=null;
    const refresh=()=>{
      const id=++request.current;controller?.abort();controller=new AbortController();const current=controller;
      let owner:string;try{owner=localOwner();}catch{setValue(null);setRhythm(null);setFailed(true);return;}
      setValue(null);setFailed(false);const timer=setTimeout(()=>current.abort(),5000);
      const active=()=>alive&&request.current===id&&localOwner()===owner;
      void readCommittedGrowth(owner,Date.now(),active,current.signal).then(value=>{if(active()){setValue(value);try{setRhythm(computeStudyRhythm(localStorage,Date.now()));}catch{setRhythm(null);}setFailed(false);}}).catch(()=>{if(alive&&request.current===id){setValue(null);setRhythm(null);setFailed(true);}}).finally(()=>clearTimeout(timer));
    };
    refresh();const timer=setInterval(refresh,60000);window.addEventListener("storage",refresh);window.addEventListener("english-learning-change",refresh);window.addEventListener("focus",refresh);
    return()=>{alive=false;request.current++;controller?.abort();clearInterval(timer);window.removeEventListener("storage",refresh);window.removeEventListener("english-learning-change",refresh);window.removeEventListener("focus",refresh);};
  },[]);
  if (chip) {
    const rank = value ? computeStudyRank(value.total) : null;
    return <section className="growth-chip rank-chip" aria-label="我的成长记录" title="成长段位与点数记录努力，不代表掌握程度">
      {failed ? <span role="alert" className="chip-state">暂不可核对</span> : !value || !rank ? <span role="status" className="chip-state">核对成长记录…</span> : (
        <button type="button" className="rank-pill-btn" onClick={onOpenRank}>
          <span className="rank-badge-num">Lv.{rank.level}</span>
          <span className="rank-pill-copy">
            <strong>{rank.title}</strong>
            <small>{value.total} 点{rank.nextFloor ? ` · 距升级差 ${rank.remainingToNext}` : " · 满级"}</small>
          </span>
          {rhythm && rhythm.currentStreak > 0 && (
            <span className="rank-streak-tag">
              <StudyIcon name="flame" size={14} />
              {rhythm.currentStreak}天
            </span>
          )}
        </button>
      )}
    </section>;
  }
  if (receipt && compact) return <aside className="growth-receipt growth-receipt-brief" aria-label="本组成长记录">
    {failed ? <p>回答已保存，成长点暂不可核对。</p> : !value ? <p role="status">正在核对成长点…</p> : <><p>✦ 累计 <strong>{value.total}</strong> 成长点{rhythm ? ` · 本周打卡 ${rhythm.weekActiveCount}/${rhythm.weekTarget} 天 · 图鉴 ${rhythm.unlockedCount}/${rhythm.totalCards}` : ""}</p>{rhythm?.nextCard && <small>下一张图鉴卡【{rhythm.nextCard.title}】：{rhythm.nextCard.hint}</small>}<details><summary>奖励说明</summary><small>这是累计点数，不是本次新增。相同目标同日尝试2点、核对通过最多3点；重复不叠加，求助不扣点。成长点不代表掌握。</small></details></>}
  </aside>;
  if (receipt) return <aside className="growth-receipt" aria-label="本组成长记录">
    {failed ? <p>本组练习已保存，成长点暂时无法核对；原记录保留。</p> : !value ? <p role="status">本组已保存，正在核对成长点…</p> : <><span className="reward-seal" aria-hidden="true">✓</span><p className="reward-title">{rhythm?.todayActive ? `今日打卡已点亮（本周 ${rhythm.weekActiveCount}/${rhythm.weekTarget} 天）` : "这一小步，留下来了"}</p><p className="reward-points">累计 <strong>{value.total}</strong> 成长点{rhythm ? ` · 图鉴卡 ${rhythm.unlockedCount}/${rhythm.totalCards} 张` : ""}</p>{rhythm?.nextCard && <p className="reward-next-hint">下一张收集卡【{rhythm.nextCard.title}】：{rhythm.nextCard.hint}</p>}<small>本组已保存。本专项同日尝试2点，全部核对通过最多3点；累计点数不代表本次新增，重复不叠加，求助不扣点。</small></>}
  </aside>;
  return <section className={`goal-panel growth-progress ${compact?"growth-compact":""}`} aria-label="我的成长记录">
    <h2>努力也有迹可循</h2>
    {failed?<p role="alert">成长记录暂时无法核对，原始数据未修改；恢复读取后再显示点数。</p>:!value?<p role="status">正在核对已保存的成长记录…</p>:<>
      <p className="growth-total"><strong>{value.total}</strong> 成长点 <span>· {value.earned} 个私人过程成就</span></p>
      <p>每次认真练习，都值得留下记录。求助不扣点，重复不叠加。</p>
      <small>按保留的学习记录复算，成长点不是掌握度或中考分数。</small>
      {!compact&&<ul className="growth-badges">{value.badges.filter(badge=>badge.earned).map(badge=><li key={badge.id}><strong>{badge.title}</strong><p>{badge.evidence}</p></li>)}{!value.earned&&<li>保存第一个学习步骤，就会出现你的过程成就。</li>}</ul>}
      <details><summary>{compact?"看看本次成长规则":"点数怎么来的，接下来能做到什么"}</summary>
        <ul><li>词卡起步与首次检查：{value.wordPoints} 点。每词起步2点，首次检查再1点，重复不再加。</li><li>短文已保存阶段：{value.passagePoints} 点。每句听读、跟读、回忆各首次2点；每篇换词首次2点。</li><li>题目与任务：{value.activityPoints} 点。相同目标同日保存尝试2点，客观核对通过最多3点；写作和口头自评每天最多2点。</li></ul>
        <p>直接核对通过与先待核对后通过，最终都是3点。参考未吻合不一律判错，帮助与掌握证据仍单独记录。</p>
        {compact?<ul className="growth-badges">{value.badges.filter(badge=>badge.earned).slice(0,3).map(badge=><li key={badge.id}>{badge.title}</li>)}</ul>:<ul className="growth-possible">{value.badges.filter(badge=>!badge.earned).map(badge=><li key={badge.id}><strong>{badge.title}</strong><p>{badge.evidence}</p></li>)}</ul>}
        <small>规则growth-v1；历史可核对记录会计入，恢复备份时按选定记录重算。没有额外领奖、兑换或排名。</small>
      </details>
    </>}
  </section>;
}
