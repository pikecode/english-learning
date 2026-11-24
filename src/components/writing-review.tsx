"use client";
import { useEffect, useState } from "react";
import { localOwner } from "../modules/storage/identity";
import { writingReview, writingVersions } from "../modules/learning/writing";
import type { SkillRecord } from "../modules/learning/skills";
export function WritingSavedReview({ text, checklist, prompts, onRevise }: { text:string;checklist:readonly boolean[];prompts:readonly string[];onRevise:()=>void }) {
  const review=writingReview(text,checklist),first=review.hints[0];
  return <section className="writing-saved-review" aria-label="已保存稿自检">
    <h4>{first?"这次先核对一处":"再读一遍，核对意思"}</h4>
    {first?<><strong>{first.label}</strong><p lang="en" className="writing-original">{first.excerpt}</p><p>{first.suggestion}</p></>:<p>这几项有限自检没有找到提示，不等于语法或内容已经正确。</p>}
    {review.hints.length>1&&<details><summary>还有 {review.hints.length-1} 项可以自查</summary><ul>{review.hints.slice(1).map(hint=><li key={hint.id}><strong>{hint.label}</strong><p className="writing-original">{hint.excerpt}</p><p>{hint.suggestion}</p></li>)}</ul></details>}
    {!!review.unchecked?.length&&<p>还可以确认：{review.unchecked.map(index=>prompts[index]).join("；")}。未勾选表示尚未自查，不表示内容一定缺失。</p>}
    <button className="secondary" onClick={onRevise}>回到草稿继续修改</button>
    <small>只做有限格式自检，不自动改稿、判断要点覆盖或提供中考评分。</small>
  </section>;
}
export function WritingVersionHistory({ records, taskId, expectedOwner }: { records:readonly SkillRecord[];taskId:string;expectedOwner:string }) {
  const versions=writingVersions(records,taskId),[selected,setSelected]=useState("");
  const [owned,setOwned]=useState(false);
  useEffect(()=>{const refresh=()=>{try{setOwned(localOwner()===expectedOwner);}catch{setOwned(false);}};refresh();window.addEventListener("storage",refresh);window.addEventListener("english-learning-change",refresh);window.addEventListener("focus",refresh);return()=>{window.removeEventListener("storage",refresh);window.removeEventListener("english-learning-change",refresh);window.removeEventListener("focus",refresh);};},[expectedOwner]);
  if(!owned)return null;
  if(!versions.length)return null;
  const latest=versions[0],others=versions.slice(1),comparison=others.find(record=>record.id===selected)??others[0];
  const draft=(record:SkillRecord,label:string)=><section aria-label={label}><h4>{label}</h4><p>{new Date(record.at).toLocaleString("zh-CN",{timeZone:"Asia/Shanghai"})}（上海时间）</p><p>{writingReview(record.text!).words} 词 · {record.assisted?"使用过帮助":"未记录额外帮助"} · {record.contentChecklist?`当时自评 ${record.contentChecklist.filter(Boolean).length} / 3` : "旧稿未保留自评明细"}</p><p className="writing-original" lang="en">{record.text}</p></section>;
  return <details className="writing-version-history" aria-label="写作已保存版本"><summary>查看这题的已保存版本 · {versions.length} 版</summary>
    <p>这里只对照已经保存的原文；当前未保存输入不会混入。</p>
    {others.length>0&&<label>选择对照稿<select aria-label="选择对照稿" value={comparison.id} onChange={event=>setSelected(event.target.value)}>{others.map((record,index)=><option key={record.id} value={record.id}>对照稿 {index+1} · {new Date(record.at).toLocaleString("zh-CN",{timeZone:"Asia/Shanghai"})}</option>)}</select></label>}
    <div className="writing-version-grid">{comparison&&draft(comparison,"对照稿")}{draft(latest,"最近保留稿")}</div>
    <small>词数变化与自评不代表语言质量提高；相同时间不推断修改先后，旧稿任务要点原文未另行补造。</small>
  </details>;
}
